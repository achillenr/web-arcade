NPM  ?= npm
NODE ?= node
PORT ?= 3000

.DEFAULT_GOAL := help
.PHONY: help install serve dev-gol build build-demineur build-gol test clean

help: ## Affiche les commandes disponibles
	@echo "Web Arcade - Commandes disponibles :"
	@echo "  make install         Installe les dependances de game-of-life-ultra (npm ci)"
	@echo "  make build           Construit demineur/dist et game-of-life-ultra/dist"
	@echo "  make serve           Lance le serveur local unifie (port 3000) avec le portail des 4 jeux"
	@echo "  make dev-gol         Lance le serveur de developpement Vite pour game-of-life-ultra"
	@echo "  make test            Execute les tests unitaires (Demineur + Solitaire)"
	@echo "  make clean           Supprime les artefacts generes de game-of-life-ultra/dist"

install:
	$(NPM) run install:gol

build-demineur:
	$(NPM) run build:demineur

build-gol:
	$(NPM) run build:gol

build: build-demineur build-gol

serve:
	$(NODE) scripts/serve.mjs --port $(PORT)

dev-gol:
	$(NPM) run dev:gol

test:
	$(NPM) test

clean:
	$(NODE) -e "require('node:fs').rmSync('games/game-of-life-ultra/dist', { recursive: true, force: true })"
