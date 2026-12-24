# Les données

| Fichier | Rôle |
|---|---|
| `src/<module>.txt` | **La source.** C'est ici qu'on corrige une question. |
| `modules.json` | Liste, ordre, noms et groupes des modules. |
| `programme.txt` | Programme officiel des concours FMPC 2021 (384 items). |
| `plan.json` | Ordre et durée des modules du plan 4 mois. |
| `colleges.pack` | Les questions des Collèges, chiffrées (page « Collèges »). Se refait avec `tools/lock-pack.js`. |
| `url_source_data.txt` | Liens vers des livres d'où tirer d'autres banques de questions, un par ligne. |
| `baked/*.js` | Généré par `node tools/build-data.js`. Ne pas modifier à la main. |

Le lien thème → item du programme se règle dans `tools/themes.txt`.

## Format d'un fichier `src/*.txt`

```
== Cas cliniques · Tome II            section

@ cas 2-315                           début d'un cas clinique (vignette jusqu'au « @ » seul)
Un homme de 70 ans, hypertendu…
@

# 2-379-1 | HTA | QCM                 identifiant | thème | type (QCM, QCS, QCG ou -) | drapeaux
Quel examen demandez-vous ?
A] Échographie
B] Scanner
= A                                   réponse(s) ; « = ? » si le livre n'en donne pas
> Commentaire du livre.               facultatif, une ligne « > » par paragraphe

@ fin                                 fin des cas : les questions suivantes sont isolées
```

L'identifiant `2-379-1` veut dire tome 2, page 379 du PDF, 1re question de la page. Il sert de clé à la
progression enregistrée dans le navigateur : **ne pas le changer**.

Drapeaux, à la suite du type, séparés par `|` :

| Drapeau | Sens |
|---|---|
| `annulee` | question annulée au concours |
| `figure` | la question renvoie à une figure que le livre n'a pas imprimée |
| `sanscas` | la question parle d'un malade dont la vignette manque dans le livre |
| `cle:2-101-3` | réponse absente ici, reprise de la même question imprimée ailleurs |
| `discorde:BD` | la même question est corrigée « B D » ailleurs dans les livres |

## Après une modification

```bash
node tools/build-data.js
```

Sur `main`, GitHub Actions le fait tout seul avant de publier.
