# Conta Google e continuidade do Impulso 6.0 RC5

## Estado
Fluxo nativo de autorização Google, API Drive, fila local e WorkManager implementados em código; interface testada com ponte simulada e regras de conflito testadas em Java. **Compilação Android e testes simulados aprovados nas edições de desenvolvimento. Credencial OAuth, conexão real e envio de dados ainda não validados. A edição release bloqueia a sincronização e não tem permissão INTERNET.** Não existe conta fake nem botão que afirme sincronização sem confirmação do Drive.

## Ativação necessária
1. Preparar JDK 17, Android SDK Platform 35, Build Tools 35.0.0 e Gradle 8.13 compatível com AGP 8.13.2. Configurar JAVA_HOME e ANDROID_HOME. O script android/build-apk.ps1 continua sendo a entrada de compilação; não instala no celular.
2. Em android, executar Gradle :app:signingReport e obter o SHA-1 da assinatura do APK que será testado. Usar assinatura estável para atualizações futuras. A chave de produção deve ficar protegida e fora do repositório.
3. No Google Cloud Console (https://console.cloud.google.com/), criar ou selecionar um projeto; ativar Google Drive API; configurar Google Auth Platform: Branding, Audience e Data Access. Durante testes, cadastrar a conta de teste autorizada.
4. Criar cliente OAuth do tipo Android com pacote br.com.impulso.local e SHA-1 exato. Não inserir segredo de cliente ou senha Google no APK. A autorização Google Play Services usa o vínculo de pacote/assinatura. Configurar cliente separado se a assinatura de produção mudar.
5. Autorizar apenas https://www.googleapis.com/auth/drive.appdata. A pasta appDataFolder permite o backup sem acesso a documentos, fotos ou outros arquivos. Não precisa de servidor próprio para esse fluxo. Verificar condições, quotas e eventuais custos do projeto antes de publicar.
6. Compilar e testar primeiro em ambiente debug dedicado, com Google Play/serviços Google, registros fictícios e conta de teste autorizada. A edição sandbox não oferece conexão Google. Testar login, consentimento negado, primeira cópia, sem internet, processo encerrado, conta removida, reautorização, conflito em dois aparelhos, troca de conta, perda de rede durante upload, restauração e atualização. Só considerar a função pronta após confirmação remota e recuperação real.

## Fluxo de uso implementado
- Dados > Conta Google > Conectar. Consentimento nativo informa que a cópia inclui todos os registros pessoais, inclusive finanças, diário, recuperação e compromisso. Seletor de conta do Android + AuthorizationClient. Não coleta senha Google. Usa Drive about.get para confirmar a identidade vinculada.
- O usuário continua utilizando o app offline. Cópias locais automáticas são mantidas em IndexedDB. Apenas depois do consentimento, checkpoints validados entram na fila persistente do Android (AtomicFile), em blocos limitados via ponte local.
- WorkManager com rede disponível, atraso inicial e limite de frequência de 15 minutos entre envios confirmados; revisão periódica a cada 30 minutos. Tarefas são aproximadas, dependem do SO e não são garantidas após parada forçada. Uma alteração que ainda não chegou à fila ao fechar abruptamente é retomada na próxima abertura.
- O cliente REST nativo usa TLS, hosts fixos, limites de tamanho, e não passa tokens ao WebView. Internet é necessária apenas para a camada nativa de sincronização; WebView mantém bloqueio de rede e CSP. Tokens são obtidos do Google Play Services quando necessário; sem servidor de tokens e sem refresh token próprio.
- Cada envio confirmado cria uma versão independente no espaço privado do app, sem substituir outras versões. Metadados contêm SHA-256. Antes do upload, comparar a assinatura do conjunto de versões conhecido com a lista remota. Se mudou, exigir escolha. Após o upload, verificar confirmação e listar novamente; caso apareça outro envio concorrente, manter ambas as versões. Nenhuma mesclagem automática de registros.
- Mostrar conta, data da última confirmação, pendências, conflito, autorização necessária e até 20 cópias mais recentes. Lista completa para comparação de versões até 5.000 arquivos; sem limpeza automática nesta versão. Limite de 5 MiB por cópia. Antes de crescer o uso, implementar retenção explícita que preserve os últimos backups de cada dispositivo.
- Para restaurar, baixar uma versão, verificar tamanho/hash, validar esquema completo, mostrar prévia, criar cópia local de segurança e confirmar antes de modificar registros. Não exige download de arquivo pelo usuário. Cancelamento preserva o progresso. Se o Drive mudou, atualizar a lista e pedir nova escolha.
- Desconectar desativa o agendamento e limpa a fila local; mantém dados locais e versões já enviadas. Uma requisição já em trânsito pode terminar. A remoção da autorização Google também pode ser feita nas conexões da Conta Google.
- Privacidade: o backup no Drive usa a proteção da conta e do provedor, não criptografia ponta a ponta nem senha adicional. A criptografia AES-GCM da exportação manual continua disponível. Não prometer recuperação de uma chave que não foi implementada.

## Referências oficiais
https://developer.android.com/identity/authorization
https://developers.google.com/workspace/drive/api/guides/appdata
https://developers.google.com/workspace/drive/api/guides/api-specific-auth
https://developers.google.com/workspace/drive/api/reference/rest/v3/about/get
https://developer.android.com/jetpack/androidx/releases/work

## Testes
tests/cloud-sync.html: fluxo do painel e fila simulada, ausência de envio antes de conectar, conflito, prévia, cancelamento, recuperação.
tests/CloudRulesTest.java: assinatura de versões e proteção contra conflito.
Executar tests/run.ps1 para a regressão completa; Android real segue obrigatório antes de habilitar uso definitivo.
