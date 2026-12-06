# Digital presence and search monitoring

Use the existing [official portfolio](https://mustafa-shah-tech.github.io/Portfolio/) as the reference for Mustafa Shah’s professional identity. The site is on GitHub Pages under `/Portfolio/`. Use that exact HTTPS URL with the trailing slash when registering a search property or linking to the homepage from another profile.

## Google Search Console

[PR #13](https://github.com/mustafa-shah-tech/Portfolio/pull/13) records verified ownership of the exact URL-prefix property, accepted sitemap submissions, and accepted indexing requests for the homepage and About page. At its last account check, **Sitemaps** still reported **Couldn't fetch** with zero discovered pages, while Google's live inspection reported successful fetch and allowed crawling. The homepage and About page were still unknown to Google's index at that check. Google’s smartphone Rich Results Test reported one valid `ProfilePage` item on the About page. [Google test result from PR #13](https://search.google.com/test/rich-results/result/r%2Fprofile-page?id=Wq-kQZmwOZgGruGxPlMCVQ)

The live homepage serves the ownership tag. The [sitemap index](https://mustafa-shah-tech.github.io/Portfolio/sitemap-index.xml) and [page sitemap](https://mustafa-shah-tech.github.io/Portfolio/sitemap-0.xml) are publicly reachable. Use the signed-in account to check the current processing and indexing status.

1. Sign in with the Google account that created or owns the [portfolio property](https://search.google.com/search-console?resource_id=https%3A%2F%2Fmustafa-shah-tech.github.io%2FPortfolio%2F). If it is absent, add `https://mustafa-shah-tech.github.io/Portfolio/` as a **URL prefix** property. The HTML tag method uses the token issued to that Google account. If it differs from the existing tag, provide the new public meta tag for deployment and retain the existing one. [Google ownership verification](https://support.google.com/webmasters/answer/9008080)
2. In **Sitemaps**, open the existing `sitemap-index.xml` submission and check its latest read and processing status. If the error persists, open the reported sitemap URL and use live inspection to distinguish a fetch problem from a lagging report. Reuse this URL as the site grows. [Google Sitemaps report](https://support.google.com/webmasters/answer/7451001)
3. Use **URL Inspection** for the homepage, [About page](https://mustafa-shah-tech.github.io/Portfolio/about/), and newly published priority pages. Compare the reported canonical with the portfolio’s canonical. Use **Test live URL** to diagnose mismatches and **Request indexing** for priority pages where useful. [Google URL Inspection](https://support.google.com/webmasters/answer/9012289)
4. Use the [Rich Results Test](https://search.google.com/test/rich-results) on the About page and [Schema.org Validator](https://validator.schema.org/) for the broader graph. Search Console’s **Page indexing** and **Performance** reports show discovery and search visibility over time. [Google Search Console reports](https://support.google.com/webmasters/answer/9133276)

## Bing Webmaster Tools

The public homepage has no Bing HTML verification tag and the conventional project-level verification XML is absent. Google import can verify the Bing property without either marker. The signed-in Bing account is required to confirm its current state.

1. Sign in to [Bing Webmaster Tools](https://www.bing.com/webmasters/) and check whether the portfolio property already exists.
2. If it is absent and Google Search Console ownership is verified, choose **Import from Google Search Console** and select the exact `/Portfolio/` property. Bing can import ownership and the sitemap. Alternatively, choose **Add your site manually**, enter the exact URL, and select the **HTML Meta Tag** method. In the GitHub repository, open **Settings → Secrets and variables → Actions → Variables** and create `BING_SITE_VERIFICATION` with the content value from the public `msvalidate.01` tag. Run **Build and deploy portfolio** on `main` and click **Verify** in Bing after deployment. [Bing verification guide](https://www.bing.com/webmasters/help/add-and-verify-site-12184f8b)
3. In **Sitemaps**, confirm that the index was imported or submit `https://mustafa-shah-tech.github.io/Portfolio/sitemap-index.xml`. Check progress in **Sitemaps** and inspect the homepage and About page in **URL Inspection**. [Bing Sitemaps](https://www.bing.com/webmasters/help/Sitemaps-3b5cf6ed)

The Pages project controls its own HTML and sitemap. The host-level crawler rules would be at `https://mustafa-shah-tech.github.io/robots.txt`. The project’s `/Portfolio/` path leaves those rules under the control of the account’s root site. [Google robots.txt guidance](https://developers.google.com/search/docs/crawling-indexing/robots/robots_txt)

## Professional profiles

Use **Mustafa Shah** as the professional display name and **Software Developer & Web Developer** as the role. Keep **Shah G** as an alternate name where useful. Use the portfolio URL in profile website fields. Keep education and laboratory experience in the relevant background sections.

- **GitHub.** The public profile uses the correct name. Its bio still leads with laboratory study and freelance availability, and its website field is empty. In **Settings → Public profile**, use “Software Developer & Web Developer building practical web applications, desktop utilities, and automation.” Add the official website URL. The repository’s **About** website field can use the same URL. The connected GitHub integration returned HTTP 403 for both updates. [GitHub profile settings](https://github.com/settings/profile) · [Portfolio repository](https://github.com/mustafa-shah-tech/Portfolio)
- **LinkedIn.** Set the headline to “Software Developer & Web Developer,” name independent software development accurately, and put the official portfolio in the website or Featured section. Review the public view after saving. [LinkedIn profile](https://www.linkedin.com/in/mustafa-shah-1aa739314/)
- **Other networks.** The website links the owner-provided profiles. Instagram and Facebook returned public identity pages and TikTok returned the specified profile URL. LinkedIn and X restricted automated public access, so confirm their display information in the signed-in accounts. Keep professional positioning consistent where a profile is used for development. [X](https://x.com/MUSTAFASHA5028) · [Instagram](https://www.instagram.com/shahg0411/) · [Facebook](https://www.facebook.com/profile.php?id=100084870532232) · [TikTok](https://www.tiktok.com/@mustafashah0411)

## Authority and future Knowledge Panel

1. Keep the official About page accurate and cite real project repositories, releases, and demos. Keep the site, professional profiles, CV, and project profile links current.
2. Publish technical notes from completed work. Include concrete examples and link directly to the relevant code, issue, release, or demo. Use explicit editorial credit if a piece includes another person’s work.
3. Maintain useful README files and changelogs. Participate in relevant open-source communities where there is work to contribute. When a project earns an independent mention or citation, keep its URL with the project records.
4. Review search impressions, clicks, coverage, and canonical errors monthly in both consoles. Compare the homepage, About page, and project or article pages. Check public profiles quarterly and after changing role descriptions or portfolio URLs.
5. Google chooses whether a Knowledge Panel appears. If a panel representing Mustafa Shah appears and offers a claim option, claim it through Google and suggest factual corrections with supporting sources. [How Google’s Knowledge Graph works](https://support.google.com/knowledgepanel/answer/9787176) · [Claim a Knowledge Panel](https://support.google.com/knowledgepanel/answer/7534902)

Use the search consoles for privacy-friendly aggregate **search** metrics. Direct and referral visits would require a separately configured analytics service. The site loads no analytics tag or advertising script.
