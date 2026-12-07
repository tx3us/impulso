# Impulso 5.9 - ponto de retomada (06/12/2026)

## Estado atual
- Versoes 5.4 a 5.9 desenvolvidas. Android 5.9 (versionCode 7), APK debug, instalado no Moto G10 Android 11. Dois temas, seis ranks, cores automaticas, HUD, feedback de XP e mentor adaptativo.
- 5.7: janela livre com margem, missoes agendadas, estimativas e foco de 15/25/45 min.
- 5.8: verificacao integral do arquivo exportado e invalidacao da previa antiga de importacao. Exportacao real para Downloads e leitura/previa confirmadas no aparelho; restauracao real cancelada para preservar registros.
- 5.9: relogio compartilhado evita callbacks duplicados na retomada; grafico semanal so e reconstruido quando necessario e visivel.
- 48/48 cenarios de navegador (320,390,1280 px), 3/3 suites Java e 1/1 teste Node do relogio aprovados. Build debug e assinatura v2 verificados.
- Notificacao nativa real agendada para 23:45 e confirmada ate 23:45:08 com app em segundo plano. Lembrete de teste removido e alarme futuro cancelado.
- Dados existentes preservados. Medicoes pontuais PSS 100.0 MiB (5.8) e 102.8 MiB (5.9); abertura 1.85 s e 1.63 s. Sem conclusao de economia de bateria.

## Retomada
1. Conferir Git local/remoto e APK 5.9; ligar e reconectar Moto G10 via ADB.
2. Validar OAuth/Google Drive com consentimento, sem publicar dados pessoais. Testar restauracao real em ambiente de teste isolado e backup criptografado nativo.
3. Avaliar lembretes apos reinicio e parada forcada (restricoes do Android), consumo de bateria e outros dispositivos.
4. Preparar 6.0: auditoria de funcionalidades, refinamento visual, configuracoes, primeiro acesso, assinatura de producao e revisao de privacidade.
5. Regra: implementar, corrigir, testar, commit, push apos validacao. Nunca publicar chaves, credenciais, backups pessoais ou capturas do celular.

## Ambiente
Windows TX3US; JDK 17, Gradle 8.13, SDK 35, Build Tools 35.0.0, SDK Manager oficial 19.0. Android Studio instalado. Usar scripts existentes quando a politica do Windows permitir; nao desativar protecoes. APK em android/app/build/outputs/apk/debug/app-debug.apk. Repositorio tx3us/impulso.
