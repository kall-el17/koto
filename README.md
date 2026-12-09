# Koto

A lightweight writing editor with its own markup language.

Koto is a web-based writing editor built with HTML, CSS, JavaScript, and JSON. It features a custom text parser that allows users to format documents, create reusable word definitions, insert media, manage multiple documents, and customize their writing environment.

The project is designed to be simple, flexible, and accessible.

Anyone can use, modify, and build upon Koto's source code.

---

# Koto

Um editor de escrita leve com sua própria linguagem de marcação.

Koto é um editor de escrita baseado na web, desenvolvido com HTML, CSS, JavaScript e JSON. Ele possui um interpretador de texto próprio que permite formatar documentos, criar definições reutilizáveis de palavras, inserir mídias, gerenciar múltiplos documentos e personalizar o ambiente de escrita.

O projeto foi desenvolvido para ser simples, flexível e acessível.

Qualquer pessoa pode utilizar, modificar e desenvolver a partir do código-fonte do Koto.

---

# Features / Funcionalidades

- Custom markup language / Linguagem de marcação própria.
- Multiple independent documents / Múltiplos documentos independentes.
- Custom themes / Temas personalizáveis.
- Word definitions and reusable values / Definições de palavras e valores reutilizáveis.
- Media embedding / Incorporação de mídias.
- Document statistics / Estatísticas do documento.
- Undo and redo / Desfazer e refazer.
- PDF export / Exportação para PDF.
- JSON document saving / Salvamento de documentos em JSON.
- Automatic capitalization and links / Capitalização automática e links automáticos.

# Syntax / Sintaxe

Syntax| Description
"**text**"| Bold / Negrito
"*text*"| Italic / Itálico
"~text~"| /Strikethrough / Riscado/
"__text__"| Underline / Sublinhado
"`text`"| Highlight / Destaque
"> item"| List item / Item de lista
"---"| Horizontal divider / Divisor horizontal
"# Heading"| Heading 1–6 / Título 1–6
"-! text !-"| Attention box / Caixa de aviso
"@URL"| Embed media or link / Incorporar mídia ou link
"@URL | caption"| Media with caption / Mídia com legenda

Tables / Tabelas

Tables can be created using "tab", with "|" separating columns and "/" separating row values.

As tabelas podem ser criadas utilizando "tab", com "|" separando colunas e "/" separando os valores das linhas.

Example / Exemplo:

tab Name: Alice/Bob | Age: 20/25

Word Definitions / Definições de palavras

The "word" and "counter" commands allow you to create reusable text definitions within each document.

Os comandos "word" e "counter" permitem criar definições de texto reutilizáveis dentro de cada documento.

word greeting = Hello, world!

word greeting

To delete a definition / Para excluir uma definição:

word greeting = delete

Each document has its own independent dictionary.

Cada documento possui seu próprio dicionário independente.

Commands / Comandos

Command| Description
"!help"| Show help / Exibir ajuda
"!save"| Save document / Salvar documento
"!undo"| Undo / Desfazer
"!redo"| Redo / Refazer
"!clear"| Clear document / Limpar documento
"!delete"| Delete current document / Excluir documento atual
"!stats"| Document statistics / Estatísticas do documento
"!export"| Export to PDF / Exportar para PDF
"!download"| Download document / Baixar documento

Settings / Configurações

Command| Description
"!autocap on/off"| Automatic capitalization / Capitalização automática
"!autolink on/off"| Automatic links / Links automáticos
"!theme light"| Light theme / Tema claro
"!theme dark"| Dark theme / Tema escuro
"!theme dracula"| Dracula theme / Tema Dracula
"!theme parchment"| Parchment theme / Tema pergaminho
"!theme forest"| Forest theme / Tema floresta
"!theme midnight"| Midnight theme / Tema meia-noite
"!theme auto"| Automatic theme / Tema automático

Date and Time / Data e hora

date
date-time

- "date" inserts the current date.

- "date-time" inserts the current date and time.

- "date" insere a data atual.

- "date-time" insere a data e a hora atuais.

Document Management / Gerenciamento de documentos

Koto supports multiple independent documents. Each document can have its own content, settings, and word definitions.

Koto oferece suporte a múltiplos documentos independentes. Cada documento pode ter seu próprio conteúdo, configurações e definições de palavras.

Documents can be saved and accessed through the document menu. They are stored as JSON files, allowing users to manage as many documents as their available device storage permits.

Os documentos podem ser salvos e acessados pelo menu de documentos. Eles são armazenados como arquivos JSON, permitindo que cada pessoa gerencie quantos documentos seu espaço de armazenamento permitir.

Technologies / Tecnologias

- HTML
- CSS
- JavaScript
- JSON

Source Code and Usage / Código-fonte e utilização

Koto's source code is open for everyone to use.

You are free to use the source code, modify it, experiment with it, and build your own projects based on it.

There is no requirement to be affiliated with the original project to use its code.

O código-fonte do Koto está aberto para qualquer pessoa utilizar.

Você pode utilizar o código, modificá-lo, experimentar com ele e desenvolver seus próprios projetos a partir dele.

Não é necessário ter qualquer vínculo com o projeto original para utilizar seu código.

License / Licença: A formal license has not yet been specified. Until one is chosen, the source code should not be assumed to be legally unrestricted for redistribution or modification.

Licença: Uma licença formal ainda não foi especificada. Até que uma seja escolhida, não se deve presumir que o código esteja legalmente liberado para redistribuição ou modificação.

---

Koto — Write your way.
