# Project case study evidence — Task 97

Review date: 2026-12-17. The 16 existing curated projects and routes are retained. This review uses repository documentation and verified portfolio deployment records; it does not establish independent runtime validation, clinical accuracy, transaction completion, customer outcomes or commercial performance.

## Public repository documentation

The following README blob IDs identify the documentation inspected during the review. Repository documentation is evidence of documented design and limitations, not independent confirmation of live behavior.

| Project | Public evidence | Reviewed clarification |
| --- | --- | --- |
| Khaata | [README](https://github.com/mustafa-shah-tech/khaata), blob `9b02c50bafb1a05368e8566a8dcab4f7b0747277` | Legacy application name, network requirement, sample-only portfolio demo |
| Android Inspector Pro | [README](https://github.com/mustafa-shah-tech/Pixel-Inspector-Pro), blob `9d9e0d4864894d63b2abd37c4dd5bc702242d62f` | Windows and ADB requirements; iPhone support planned |
| LanDrop | [README](https://github.com/mustafa-shah-tech/LanDrop), blob `9d68d4ca4c0f1af79340e810e836135f0b85f87e` | All-interface binding; trusted local networks only |
| LabRef | [README](https://github.com/mustafa-shah-tech/LabRef), blob `fa65f5b77e024c4d015f3162ff11619deec7e33e` | Reference material, not diagnosis; external font dependency |
| Chess Mini | [README](https://github.com/mustafa-shah-tech/chess-mini), blob `b454dbed75b29e266eb9ec22846ca01bb10f1a54` | Practice worker, Telegram entry, online testing limitation |
| DevToolbox | [README](https://github.com/mustafa-shah-tech/devtoolbox), blob `aefb17d121745641db545b195245326be05a38c9` | No backend/build step; portfolio demo covers one utility |
| Student Finance & Scholarship | [README](https://github.com/mustafa-shah-tech/student-finance-and-scholarship), blob `1797ba9f8dc7d8759a005d20dac73b1a53d1f281` | Local eligibility filtering and estimate limitations |
| Professional Web Demos | [README](https://github.com/mustafa-shah-tech/my-demos), blob `165bedc5f5a51e615f2d406c9d78cf32e4ca6f30` | Studio Alpha, FlowTech AI and The Artisan Kitchen are design concepts |
| Madrasa Madinatul Ilm | [README](https://github.com/mustafa-shah-tech/madrasa-madinatul-ilm), blob `981b3ea8dd5a735d92c92e2605d17e0e90d3b055` | External verse/prayer integrations; documented 24-hour verse cache |
| LOVCUS | [README](https://github.com/mustafa-shah-tech/LOVCUS), blob `9e8011ab574e6c2cd3e3921eb7db5ce1dc13e712` | Supabase dependency and external checkout |
| Alfaisal Perfumes | [README](https://github.com/mustafa-shah-tech/alfaisal-perfumes), blob `cbe9a4f24487ea4b137cf412dc34fe27f165976f` | Quote workflow, no cart, Firebase dependencies |
| BazUp Media | [README](https://github.com/mustafa-shah-tech/BazUp-Media), blob `c599d46c425bf3779b3e08a8f2b64eb110d7f63c` | Frontend WhatsApp contact handoff |

## Private-source projects

Owner-authorized repository documentation for LabTech Pro, MedLab AI and SaveMedia was inspected. Their private status remains unchanged. No private repository URLs, source snippets, configuration values or internal identifiers are published here. Public case study clarifications are confined to already disclosed application scope and high-level limitations. LabTech Pro also has public release metadata verified in Task 96.

## Developer Portfolio

Evidence: the existing public deployment workflow, local admin QA and production QA records for Task 96 (runs 50025590087, 50025589990, 50025590131 and 50025792484). The public static site and separate authenticated Worker are distinct operating surfaces. Hosted owner acceptance remains pending under Task 95.

## Regression coverage

`tests/project-case-studies.test.mjs` checks required narrative sections, private-source flags, explicit limitations, demo scope and deployment descriptions. These content assertions complement but do not replace source review or live project acceptance. The existing build workflow includes them through `npm test`.

No new project, demonstration, paid resource or remote infrastructure was created.
