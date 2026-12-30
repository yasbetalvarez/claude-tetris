---
description: Crea un worktree en .trees/ y ejecuta ahí el requerimiento, aislado del código principal
argument-hint: <requerimiento>
allowed-tools: Bash(git worktree add:*), Bash(git worktree list:*), Bash(git branch:*), Bash(git status:*)
---

## Requerimiento

$ARGUMENTS

## Contexto

- Worktrees (el primero es el repositorio principal): !`git worktree list`
- Ramas existentes: !`git branch --all`
- Cambios sin confirmar: !`git status --short`

## Instrucciones

Si el requerimiento está vacío, pregunta qué hay que hacer y no crees nada.

1. **Elige el nombre** a partir del requerimiento: kebab-case, sin tildes, espacios ni `/`, de 2 a 4 palabras que lo describan (por ejemplo, "agrega un botón de pausa" → `boton-pausa`). No debe coincidir con ninguna rama ni worktree existente: `git worktree add` reutilizaría la rama vieja en lugar de crear una nueva. No pidas confirmación del nombre.

2. **Crea el worktree** desde la raíz del repositorio principal:

   ```bash
   git worktree add .trees/<nombre>
   ```

   Esto crea la rama `<nombre>` a partir del commit actual. Si falla, muestra el error y detente; no uses `--force` ni trabajes en el código principal como alternativa. Los cambios sin confirmar no se copian al worktree: si el requerimiento depende de ellos, avisa antes de continuar.

3. **Ejecuta el requerimiento de inmediato, solo dentro del worktree.** Entra con `cd` a `<raíz>/.trees/<nombre>` y usa rutas absolutas dentro de esa carpeta para leer, buscar, editar y ejecutar comandos. No modifiques archivos del directorio principal ni de otros worktrees, ni cambies sus ramas.

4. **Verifica** el resultado con los medios que tenga el proyecto y comprueba con `git status` que los cambios quedaron solo en el worktree.

5. **Termina con un resumen**: ruta del worktree, rama, qué cambió y qué se verificó. No hagas commit, push, merge ni elimines el worktree salvo que el requerimiento lo pida.
