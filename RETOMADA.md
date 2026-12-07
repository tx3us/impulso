# Impulso - ponto de retomada RC9.1 (07/12/2026)

## Estado salvo
- Trabalho conjunto ChatGPT/Codex consolidado na base 685e056 (main sincronizada com origin/main).
- Ciclo 1 em andamento: validação de backups, diário persistente de restauração e cofre experimental AES-256-GCM com Android Keystore, AtomicFile e controle de revisão.
- SecureVaultBridge verifica origem e frame principal, limita solicitações e valida JSON; vault-migration.js permite copiar e conferir registros apenas na edição sandbox. A ponte antiga permanece ativa.
- RC9.1: 69/69 cenários de navegador, 3/3 Java, 1/1 Node; build APK/AAB aprovado; Lint 0 erros/6 avisos. Cofre físico conferido na revisão 2 antes e depois da parada forçada/reabertura.
- APKs no diretório android/app/build/outputs. Principal RC9 (18), sandbox RC9.1-vault-preview (19), releasecheck RC9 (18). Nenhuma publicação de produção, assinatura definitiva ou autorização Google.

## Próxima etapa
1. Conferir Git e ADB. Usar apenas registros fictícios nas edições isoladas.
2. Validar nativamente adulteração, chave indisponível, interrupção durante commit e conflito de revisões; não alterar cofre de usuário real.
3. Planejar migração verificável e reversível para fonte primária criptografada, incluindo cópias automáticas. Preservar originais até comprovar recuperação e integridade; não apagar localStorage/IndexedDB prematuramente.
4. Migrar capacidades restantes da ponte nativa com validação de origem/frame. Revisar dependências AndroidX WebKit e seis avisos Lint. Manter Drive desativado em release.
5. Somente depois da validação do Ciclo 1 avançar para Ciclo 2 (arquitetura), Ciclo 3 (UX/UI) e Ciclo 4 (performance/resiliência), com testes e commit por etapa.
6. Direção de design: Solo Leveling + Blue Lock, minimalismo, marca completa apenas na Home, dois temas e cor automática dos seis ranks. Qualidade e funcionalidade antes de adicionar módulos.

## Limpeza solicitada
- Escopo: dados descartáveis de br.com.impulso.local.sandbox e br.com.impulso.local.releasecheck, mantendo os APKs instalados. Não limpar a edição principal, não restaurar o aparelho de fábrica, não excluir conta Google nem arquivos compartilhados em Downloads.
- Não publicar backups, chaves, registros pessoais ou capturas do celular. Testes anteriores ficam documentados em RELEASE-6.0.md e AUDITORIA-SEGURANCA.md; dados fictícios podem ser recriados.

---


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
