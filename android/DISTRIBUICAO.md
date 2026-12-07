# Preparação de distribuição do Impulso 6.0

## Edições
- debug: desenvolvimento, mantém a integração Google experimental sob consentimento explícito.
- sandbox: pacote separado, sem INTERNET e sem sincronização.
- release: não depurável, sem INTERNET, integração Google desativada na ponte nativa, no worker e na interface. Não habilitar até validar OAuth, conflitos, restauração e privacidade em ambiente real.

## Compilar
No diretório android, com o ambiente JDK 17, SDK 35 e Gradle 8.13 preparado:
- :app:assembleRelease para APK de produção sem assinatura.
- :app:bundleRelease para AAB de distribuição sem assinatura.
- :app:lintRelease para análise estática.
- Conferir manifesto final e ausência de permissão INTERNET e application-debuggable no APK release.
- Artefatos em app/build/outputs. Não publicar o APK debug ou sandbox como produção.

## Assinatura e migração
A assinatura atual do Moto G10 é de desenvolvimento. Não reutilizar a chave debug para distribuição. O proprietário deve criar e custodiar a chave de produção e suas cópias protegidas, preferencialmente pelo Android Studio. Não salvar senhas, chaves ou arquivos de configuração privada no Git.
O Android exige certificado compatível para atualizar um aplicativo instalado. Não instalar uma release com outra chave sobre a edição debug, nem desinstalar a edição existente sem exportar e conferir um backup protegido, confirmar a estratégia de migração e obter autorização. Para o Google Play, preparar AAB assinado com a chave de upload e configurar Play App Signing. A impressão SHA-1 do certificado efetivamente usado na distribuição deve corresponder ao cliente OAuth Android.

## Google Drive
A integração utiliza apenas drive.appdata. Antes de habilitar release, criar projeto Google Cloud, habilitar Drive API, configurar Branding/Audience/Data Access e cadastrar cliente OAuth Android com pacote e SHA-1 corretos. Usar uma conta de teste expressamente autorizada. Não colocar segredos OAuth no APK. Verificar primeiro em dados fictícios. A versão sandbox não possui rede e não pode testar OAuth real; usar instalação de desenvolvimento dedicada e sem registros pessoais.
Testar negativa de consentimento, cópia confirmada, perda de conexão, recuperação real, conflito de versões, alteração de conta e revogação. Cópias no Drive não são criptografadas com senha adicional. Nenhum teste real foi executado nesta fase.
 
## Antes de distribuir
Concluir testes de Android recentes, regressão, revisão de avisos Lint, política pública de privacidade e contato real do responsável, declaração de segurança de dados e requisitos vigentes do canal de distribuição. A orientação dentro do app não substitui a política pública. Não declarar aprovação de loja ou conformidade sem validação.

## Referências
https://developer.android.com/studio/publish/app-signing
https://developer.android.com/google/play/app-updates
https://developer.android.com/identity/authorization
https://developers.google.com/workspace/drive/api/guides/appdata

## Validação local de produção (RC6)
A variante releasecheck usa as configurações de release, pacote br.com.impulso.local.releasecheck, nome de instalação Impulso Validação, marcador interno de teste e certificado debug somente para instalação de laboratório. Não é um APK de distribuição. Não é depurável nem possui INTERNET. Comando Gradle :app:assembleReleasecheck; não substitui a instalação principal. Usar exclusivamente dados fictícios.

## Revisão Lint RC6
0 erros e 6 avisos, sem supressões. Corrigidos quatro avisos por tratamento explícito de falhas de escrita de agendamento/listagem e apply para status informativo. A gravação síncrona de desconexão continua deliberada (revisar tratamento de falha); WebView necessita JavaScript, com rede e acesso a arquivos bloqueados e CSP. Atualização de SDK/WorkManager exige testes de compatibilidade; não mudar apenas para silenciar Lint. Recurso launcher WebP não usado continua preservado para revisão de identidade visual.
