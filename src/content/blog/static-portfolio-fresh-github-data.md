---
title: Keeping GitHub data fresh on a static portfolio
description: Use a scheduled Astro build to publish public repository data with an explicit freshness timestamp and a useful fallback.
date: 2026-12-06
category: Web development
tags: [Astro, GitHub Pages, Static sites]
project:
  label: Explore the public repository directory
  path: projects/#public-repositories
---
A static portfolio can show fresh data without making every visitor call the GitHub API. This site fetches public metadata when Astro builds, then publishes ordinary HTML. GitHub Actions runs the same build on a schedule and after changes to the main branch.

## Fetch and validate before rendering

The repository directory uses the public user-repositories endpoint. It checks the owner and visibility of each record, constructs its own GitHub links, and validates pagination before retrieving the next page. An incomplete page sequence should never look like a complete inventory.

## Treat the timestamp as part of the feature

The directory displays when it last checked GitHub. That timestamp describes the deployed snapshot. Scheduled jobs can run late, and a push can trigger an earlier rebuild. Both paths use the same fetch code. A GitHub repository’s last push date is a separate value and describes when GitHub last recorded a push to that repository.

## Give visitors a useful fallback

The curated project pages remain available if GitHub limits requests or the API is unreachable. In that case, the directory shows its unavailable state and sends visitors to GitHub for the latest information. A failing dependency can affect one section without making the portfolio unusable.

## Verify the deployed path

GitHub Pages serves this project under `/Portfolio/`. Check a nested page, the sitemap, and the built asset URLs against that prefix. A successful build by itself cannot detect every broken production link.
