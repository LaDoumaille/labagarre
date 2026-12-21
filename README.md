# LA BAGARRE 2027

Le site de LA BAGARRE, l'événement de Caïssa Bordeaux : https://ladoumaille.github.io/labagarre/

- `index.html` : l'accueil (l'intro, puis l'écran vivant)
- `route/` : le classement de LA ROUTE, en direct
- `concept/` : le concept et les règles
- `dates/` : le calendrier
- `orga/` : l'espace d'organisation (mot de passe)

Ce dépôt est **généré** : ne rien modifier ici à la main. La source est le dossier `_BUILD`
(`build_site.py`, `charte.json`, `concept/template.html`, `site/`). Les données de LA ROUTE vivent dans
Supabase (`_BUILD/site/supabase.sql` décrit la base) ; `data/route.json` en est la copie de secours, rafraîchie chaque nuit.
