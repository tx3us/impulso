# Impulso 6.0 RC2 - privacidade e ambiente isolado (07/12/2026)

- Android versionCode 9; debug 6.0-rc2 e sandbox 6.0-rc2-sandbox compilados, ambos com assinatura APK v2 validada.
- Pacote principal br.com.impulso.local preservado. Edição Impulso Teste usa br.com.impulso.local.sandbox, armazenamento separado e sem permissão INTERNET no APK conferido. A camada nativa recusa conexão Google na edição sandbox; a interface não solicita operações de nuvem.
- Backup automático do Android desativado com allowBackup=false e regras explícitas para Android 11 ou anterior, Android 12+ cloud-backup e device-transfer. Todos os nove domínios suportados excluídos. Backups iniciados pelo Impulso permanecem disponíveis. Referência: https://developer.android.com/identity/data/autobackup
- Testes direcionados sandbox e cloud-sync: 6/6 em 320, 390 e 1280 px. Política XML verificada automaticamente. Android Lint: 0 erros, 10 avisos (RC1: 11). Regressão completa de RC1: 48/48 navegador, 3/3 Java, 1/1 relógio. A regressão completa ainda não foi repetida para RC2.
- Bloqueios: Moto G10 sem ADB; emulador instalado (Medium_Phone_API_37.0) acusa falta de driver de aceleração. Nenhuma configuração de segurança ou virtualização do Windows foi alterada. Instalação e restauração reais ainda não verificadas para RC2. Google Drive real, assinatura de produção, testes de bateria e compatibilidade em outros Androids permanecem pendentes.
- APKs: android/app/build/outputs/apk/debug/app-debug.apk e android/app/build/outputs/apk/sandbox/app-sandbox.apk. Para compilar a edição isolada: Gradle :app:assembleSandbox. Não importar backups pessoais na edição sandbox; usar registros fictícios.


# Impulso 6.0 RC1 - candidato a lançamento (07/12/2026)

## Entregas
- Guia de primeiros passos recolhido no Mentor, acessível em Configurações. Quatro indicadores derivados dos registros reais, sem XP extra, sem criar dados e sem exigir conta.
- Restauração de cópia Google: validar conta, sessão de conexão e assinatura da lista informadas pela ponte antes de aplicar dados locais e depois de preparar a cópia de segurança. A validação não substitui testes reais de concorrência no Drive.
- Orientação de portabilidade corrigida: arquivo exportado também permite recuperar em outro dispositivo.
- APK debug 6.0-rc1, versionCode 8, assinatura v2 conferida. Moto G10 não estava conectado; a última instalação física confirmada é 5.9.
- Android Lint: 0 erros, 11 avisos. Não equivale a auditoria de segurança completa.

- Regressão completa: 48/48 cenários web, 3/3 suites Java e 1/1 teste Node aprovados.

## Bloqueios para lançamento definitivo
- [ ] Instalar RC1 no Moto G10 sem limpar os dados, conferir tema claro/escuro, guia, progresso anterior e navegação.
- [ ] Validar backup criptografado e restauração real em ambiente isolado, sem sobrescrever registros pessoais.
- [ ] Configurar OAuth no Google Cloud, com conta de teste, pacote e assinatura correspondentes. Autorizar explicitamente antes de enviar dados. Validar conflitos e recuperação real.
- [ ] Avaliar regras de extração de dados Android 12+, confirmar isolamento de WebView e revisar avisos Lint. Não alterar commits síncronos necessários à integridade apenas para silenciar avisos.
- [ ] Testar versões recentes do Android e revisar SDK/dependências compatíveis, sem atualizar às cegas.
- [ ] Verificar lembretes após reinício, segundo plano, restrições do SO, consumo de bateria e desempenho.
- [ ] Revisar política de privacidade, informações de distribuição e assinatura de produção. Não publicar APK debug como release final. Não armazenar chave/credencial no Git.

## Retomada
Histórico e testes físicos até 5.9 estão em RETOMADA.md. Usar tests/run.ps1 quando permitido pela política do Windows. A conexão Google é opcional; os dados locais continuam disponíveis sem internet. A versão final 6.0 depende dos testes acima.
