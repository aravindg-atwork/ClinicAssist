using System.Threading.Channels;
using MailKit;
using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;

namespace ClinicAssist.Api.Shared;

public interface IMail { void Send(string to, string subject, string text); }

public sealed class MailSettings
{
    public string Host { get; init; } = "";
    public int Port { get; init; } = 587;
    public string User { get; init; } = "";
    public string Password { get; init; } = "";
    public string From { get; init; } = "";
    /// <summary>Only for the pretend mailbox used while developing.</summary>
    public bool Plain { get; init; }
}

/// <summary>Sends in the background, so how long a request takes never hints at whether an email address has an account.</summary>
public sealed class SmtpMail(MailSettings to, ILogger<SmtpMail> log) : BackgroundService, IMail
{
    readonly Channel<MimeMessage> _queue = Channel.CreateBounded<MimeMessage>(1000);

    public void Send(string address, string subject, string text)
    {
        var m = new MimeMessage { Subject = subject, Body = new TextPart("plain") { Text = text } };
        m.From.Add(MailboxAddress.Parse(to.From));
        m.To.Add(MailboxAddress.Parse(address));
        if (!_queue.Writer.TryWrite(m)) log.LogError("The email queue is full, so an email was dropped");
    }

    protected override async Task ExecuteAsync(CancellationToken stop)
    {
        await foreach (var m in _queue.Reader.ReadAllAsync(stop))
            for (var attempt = 1; attempt <= 3; attempt++)
                try
                {
                    using var smtp = new SmtpClient();
                    await smtp.ConnectAsync(to.Host, to.Port, to.Plain ? SecureSocketOptions.None : to.Port == 465 ? SecureSocketOptions.SslOnConnect : SecureSocketOptions.StartTls, stop);
                    if (to.User != "") await smtp.AuthenticateAsync(to.User, to.Password, stop);
                    await smtp.SendAsync(new SendRequest(m), stop);
                    await smtp.DisconnectAsync(true, stop);
                    break;
                }
                catch (Exception e) when (e is not OperationCanceledException)
                {
                    log.LogError(e, "Sending an email failed on attempt {Attempt}", attempt);
                    if (attempt < 3) await Task.Delay(TimeSpan.FromSeconds(attempt * 5), stop);
                }
    }
}
