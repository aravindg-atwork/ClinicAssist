FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY Directory.Build.props global.json ./
COPY ClinicAssist.Api/ClinicAssist.Api.csproj ClinicAssist.Api/packages.lock.json ClinicAssist.Api/
RUN dotnet restore ClinicAssist.Api --locked-mode
COPY ClinicAssist.Api ClinicAssist.Api
RUN dotnet publish ClinicAssist.Api -c Release --no-restore -o /out

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /out .
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "ClinicAssist.Api.dll"]
