# Impulso Android 4.4

Estado: base nativa implementada, **ainda não compilada nem instalada**.

## Arquitetura
- WebView com conteúdo estático em https://appassets.androidplatform.net/assets/index.html; apenas arquivos empacotados com nome permitido e endpoint de importação temporário são atendidos. A permissão INTERNET existe desde 5.0 para a camada nativa Google; a WebView continua sem rede externa. Links HTTPS externos exigem confirmação e abrem no navegador do sistema, fora do WebView.
- Sem acesso geral a arquivos, conteúdo de terceiros ou pop-ups. Ponte nativa restrita às operações de arquivo, com identificadores e tamanhos limitados. CSP bloqueia frames e scripts externos.
- Armazenamento DOM local com origem estável, salvo no sandbox do aplicativo. Desinstalar ou limpar dados pode apagar o progresso. Não há migração automática do navegador: exporte e importe pelo backup.
- Exportação e importação via Storage Access Framework, com seleção explícita do usuário. Backup normal até 5 MB; cópia bruta de emergência até 12 MiB no Android, não importável. Restauração aguarda confirmação de gravação do backup de segurança; se o usuário cancelar, não altera dados.
- Botão voltar fecha diálogos, retorna no histórico e protege alterações pendentes de armazenamento. Insets, teclado e recuperação de processo de renderização previstos.

## Compilação futura
Instale JDK 17, Android SDK Platform 35, Build Tools 35.0.0 e Gradle 8.13 (ou Android Studio compatível com AGP 8.13.2). Configure JAVA_HOME e ANDROID_HOME. Execute android/build-apk.ps1 apenas quando solicitado. O Gradle sincroniza os JS/CSS/HTML da raiz. Não inclui testes, backups ou dados do usuário. Não instale sem autorização.

## Validação obrigatória antes de uso
- Compilar e testar em emulador/dispositivo Android 8+ e Android 15+. Validar origem offline, CSP, ponte e teclado/insets, acessibilidade, botão voltar, morte de processo, persistência ao reabrir e atualização.
- Exportar/importar backups completos e antigos, cancelamento, arquivos inválidos, arquivos grandes e falhas de escrita. Testar armazenamento local real.
- Verificar Android System WebView atualizado. O aplicativo não garante compatibilidade com WebViews antigos.
- Lembretes nativos aproximados via AlarmManager implementados no código, com permissões, janela livre na agenda, silêncio e reagendamento após reinício. Não compilados nem testados em Android real; economia de bateria, permissões e parada forçada podem impedir avisos.
- A autorização Google e a sincronização foram implementadas em código; falta configurar OAuth, compilar e testar. Não há servidor próprio ou conexão bancária. Consulte GOOGLE_SYNC.md.

## Preparacao do computador
Java 17 e Gradle 8.13 foram obtidos em pastas separadas em %LOCALAPPDATA%\ImpulsoDev, com verificacao de checksums. Java 25 e PATH global preservados.
Execute Preparar-Android.cmd: abre os termos oficiais do SDK, pede confirmacao explicita, baixa o SDK Windows dos metadados oficiais, solicita licencas pelo sdkmanager, instala Platform 35 e Build Tools 35.0.0 e chama build-apk.ps1.
Nenhuma aceitacao automatica de termos. Nenhum comando adb install. O APK de teste sera gerado apenas se o build e a verificacao de assinatura passarem.
build-apk.ps1 -PrepareOnly gera/verifica assinatura de debug e oauth-debug.txt, sem precisar do SDK. Use o SHA-1 registrado para o cliente OAuth Android. A chave de debug nao e para distribuicao de producao.
A preparacao inicial de Java, Gradle e assinatura debug passou; SDK, compilacao, OAuth e testes Android reais continuam pendentes.