# Certificado e-CNPJ A1: checklist (AFD/AEJ e eSocial)

## O que só o dono faz
1. Comprar ou renovar o **e-CNPJ A1** (arquivo `.pfx`) numa certificadora ICP-Brasil.
2. Salvar o arquivo em `C:\renovar\cofre\ecnpj.pfx`.
3. Escrever a senha do `.pfx` numa única linha, sem quebra, em `C:\renovar\cofre\ecnpj-senha.txt`.
   Essa pasta nunca vai para o GitHub.
4. Para o eSocial: ter acesso ao portal com o mesmo certificado (procuração no e-CAC, se for usar um contador).

## O que o sistema faz sozinho depois
1. Conferir o certificado:
   ```
   node tools/checar-certificado-a1.mjs --cnpj <14 dígitos>
   node tools/checar-certificado-a1.mjs --json
   ```
   A ferramenta confere se o arquivo abre, se tem a chave privada, se está no prazo, se é ICP-Brasil e se o CNPJ bate.
   A senha nunca aparece na tela.
2. Assinar o AFD e o AEJ com `node tools/assinar-afd-aej.mjs` (gera o `.p7s`).

## Códigos de saída do verificador
| Código | Significado |
|---|---|
| 0 | OK (avisa quando faltam menos de 30 dias) |
| 2 | uso errado ou `--cnpj` inválido |
| 3 | `.pfx` ou senha não encontrados |
| 4 | `.pfx` não abre (senha errada ou arquivo corrompido) |
| 7 | vencido ou ainda não válido |
| 8 | emissor não é ICP-Brasil |
| 9 | CNPJ diferente do informado |
| 10 | sem chave privada |

## Testes
`node tools/testar-certificado-a1.mjs` cria certificados falsos temporários e testa todos os códigos acima.
Precisa só do OpenSSL no PATH e não usa o certificado real.
