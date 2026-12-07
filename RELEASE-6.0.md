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
