import type { CourseContent } from '../lesson-types.ts';

const content: CourseContent = {
  slug: 'seo-and-content',
  modules: [
    // Module 1: How search works
    {
      lessons: [
        {
          title: 'Crawling and indexing',
          minutes: 18,
          summary:
            'Before a page can rank, a search engine has to find it, read it and store it. This lesson explains those first two steps and the common reasons they fail.',
          body: [
            {
              kind: 'p',
              text: 'In this course we will follow one imagined business: **Leaf & Pot**, a small online shop that sells houseplants, pots and plant care guides. Its site has a homepage, category pages (like "Low light plants"), product pages and a blog. Every technique you learn, you will see applied to Leaf & Pot first.',
            },
            {
              kind: 'p',
              text: 'Search engines work in three broad steps: **crawling** (finding pages), **indexing** (understanding and storing them) and **serving** (choosing which stored pages to show for a search). This lesson covers the first two. If a page fails here, nothing else in SEO matters, because the page simply is not in the running.',
            },
            { kind: 'h', text: 'Crawling: finding pages' },
            {
              kind: 'p',
              text: "Search engines use automated programs called **crawlers** (Google's is called Googlebot) to fetch pages. There is no central list of every page on the web, so crawlers discover new URLs mainly in two ways:",
            },
            {
              kind: 'list',
              items: [
                '**Following links** from pages they already know. A new Leaf & Pot product linked from the "Low light plants" category will be found by following that link.',
                '**Reading sitemaps**: an XML file you publish that lists the URLs you want crawled.',
              ],
            },
            {
              kind: 'p',
              text: 'You can tell crawlers which parts of your site not to fetch with a `robots.txt` file at the root of your domain. A simple example:',
            },
            {
              kind: 'code',
              lang: 'text',
              caption: 'Example robots.txt for leafandpot.example',
              code: `User-agent: *
Disallow: /cart/
Disallow: /account/

Sitemap: https://leafandpot.example/sitemap.xml`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: '`robots.txt` controls crawling, not indexing. A blocked URL can still appear in results if other sites link to it. To keep a page out of results, let it be crawled and add a `noindex` rule instead. A single wrong line like `Disallow: /` blocks your whole site from being crawled.',
            },
            { kind: 'h', text: 'Indexing: understanding and storing' },
            {
              kind: 'p',
              text: 'After fetching a page, the search engine analyzes it: the text, the title, headings, images and their alt text, links and structured data. Modern crawlers can also render JavaScript, though content that only appears after complex scripts may be processed later or less reliably than plain HTML.',
            },
            {
              kind: 'p',
              text: 'The engine also groups pages that are duplicates or near-duplicates and picks one as the **canonical** version to show. Leaf & Pot might have the same pot at `/pots/terracotta` and `/pots/terracotta?color=red`. You can suggest which URL is the main one with a canonical tag:',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<link rel="canonical" href="https://leafandpot.example/pots/terracotta">`,
            },
            { kind: 'h', text: 'Common reasons a page is not indexed' },
            {
              kind: 'table',
              head: ['Problem', 'What it looks like', 'Fix'],
              rows: [
                [
                  'No links point to it',
                  'An "orphan" page nobody can reach',
                  'Link to it from a relevant page and list it in the sitemap',
                ],
                [
                  'Blocked by robots.txt',
                  'Crawler is told not to fetch it',
                  'Remove the Disallow rule if the page should be found',
                ],
                ['noindex tag left on', 'Often after a site redesign', 'Remove the tag from pages that should appear'],
                [
                  'Duplicate content',
                  'Another URL is chosen as canonical',
                  'Choose one URL and point the others to it',
                ],
                ['Thin or low-value page', 'Crawled but not indexed', 'Make the page genuinely useful, or merge it'],
              ],
            },
            {
              kind: 'p',
              text: 'Indexing is never guaranteed, even for a good page. Google explains these basics in its [SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide), which is worth reading alongside this course.',
            },
          ],
          takeaways: [
            'Search works in three steps: crawling, indexing and serving.',
            'Crawlers find pages through links and sitemaps.',
            'robots.txt controls crawling; noindex controls whether a page appears in results.',
            'Duplicate URLs are grouped and one canonical version is chosen.',
          ],
          exercise: {
            title: "Check a site's crawl basics",
            steps: [
              "Pick a site you can study: your own, your employer's, or any small business site.",
              'Open `/robots.txt` on that domain and write down what is disallowed and whether a sitemap is listed.',
              'Open the sitemap if there is one and count roughly how many URLs it lists.',
              'Search Google for `site:` followed by the domain to see a rough sample of indexed pages (the count is only an estimate).',
              'Pick one important page and check whether you can reach it by clicking links from the homepage.',
            ],
          },
          quiz: [
            {
              question: 'You want a thank-you page to stay out of search results. What should you use?',
              options: [
                'A Disallow rule in robots.txt',
                'A noindex rule on the page',
                'A canonical tag pointing to the homepage',
              ],
              answer: 1,
              explain:
                'noindex tells search engines not to show the page; a robots.txt block only stops crawling and the URL can still appear.',
            },
            {
              question: 'What are the two main ways crawlers discover new pages?',
              options: [
                'Social media likes and email newsletters',
                'Paid ads and meta keywords',
                'Following links and reading sitemaps',
                'Page speed and mobile design',
              ],
              answer: 2,
              explain: 'Crawlers follow links from known pages and read the URLs you list in sitemaps.',
            },
          ],
        },
        {
          title: 'Ranking signals',
          minutes: 18,
          summary:
            'When someone searches, the engine sorts the indexed pages by how well they answer that search. Learn the broad families of signals and what you can influence.',
          body: [
            {
              kind: 'p',
              text: 'Once a page is indexed, it can be shown. For each search, the engine picks the pages it believes will be most helpful and orders them. Nobody outside the search companies knows the exact formulas, and they change constantly. But the main families of factors are well documented and stable, and they are what you should focus on.',
            },
            { kind: 'h', text: 'The main families of signals' },
            {
              kind: 'table',
              head: ['Family', 'The question behind it', 'Leaf & Pot example'],
              rows: [
                [
                  'Meaning',
                  'What is the searcher really asking?',
                  '"snake plant yellow leaves" means "what is wrong with my plant?"',
                ],
                [
                  'Relevance',
                  'Does this page cover that topic?',
                  'A care guide that covers yellowing leaves and their causes',
                ],
                [
                  'Quality',
                  'Is this a trustworthy, expert, helpful source?',
                  'Clear advice, author with real plant care experience, accurate details',
                ],
                [
                  'Usability',
                  'Is the page easy to use on this device?',
                  'Loads quickly on a phone, no layout jumping, readable text',
                ],
                [
                  'Context',
                  'Who, where and when is the searcher?',
                  'Location and language shape results for "plant shop near me"',
                ],
              ],
            },
            { kind: 'h', text: 'Relevance is more than keywords' },
            {
              kind: 'p',
              text: 'Early search engines leaned heavily on exact words. Today they understand synonyms and topics. A page about "repotting a monstera" can rank for "how to move monstera to bigger pot" without containing that exact phrase. Using the words people use still helps, especially in titles and headings, but repeating a keyword over and over ("keyword stuffing") does not help and can count against you.',
            },
            { kind: 'h', text: 'Quality and links' },
            {
              kind: 'p',
              text: "Links from other sites have long been one of the ways search engines judge whether a page is useful and trusted: if many relevant, respected sites link to a page, that is a sign it is worth something. Quality of links matters far more than quantity. Buying links or swapping them in bulk breaks Google's spam policies and can lead to penalties.",
            },
            {
              kind: 'p',
              text: "Google's guidelines for its human quality raters describe a framework called **E-E-A-T**: experience, expertise, authoritativeness and trustworthiness. It is not a single score you can measure, but it is a useful checklist. A guide to caring for a fiddle leaf fig, written by someone who has grown them for years, with photos from their own collection, shows experience in a way a generic list cannot.",
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Be careful with lists of "200 ranking factors" or claims that a specific trick guarantees page one. No outsider knows the exact weights. Focus on what search engines clearly ask for: relevant, helpful, trustworthy pages that work well for users.',
            },
            { kind: 'h', text: 'What you can actually influence' },
            {
              kind: 'list',
              items: [
                'Pick topics your audience searches for, and answer them better than the current results (Module 2).',
                'Make titles, headings and structure clearly match the topic (Module 3).',
                'Make pages fast, mobile friendly and easy to use (Module 3).',
                'Publish work that shows real experience, so other sites want to link to and mention it (Module 4).',
              ],
            },
            {
              kind: 'p',
              text: "For an accessible overview of ranking with plenty of examples, read the ranking chapter of Moz's [Beginner's Guide to SEO](https://moz.com/beginners-guide-to-seo).",
            },
          ],
          takeaways: [
            'Ranking weighs meaning, relevance, quality, usability and context.',
            'Search engines understand topics and synonyms; keyword stuffing does not help.',
            'A few relevant, earned links beat many bought ones, and buying links breaks spam policies.',
            'E-E-A-T is a useful checklist for showing experience and trust.',
          ],
          exercise: {
            title: 'Reverse-engineer one results page',
            steps: [
              'Pick a search your audience might type, such as "how often to water a peace lily".',
              'Open the top five organic results and note for each: type of page, length, format (list, guide, video), and who wrote it.',
              'Write what the top results have in common.',
              'Note one thing none of them does well (missing photos, no clear answer at the top, outdated advice).',
              'Write two sentences on how your page could be more helpful than all five.',
            ],
          },
          quiz: [
            {
              question: 'Which approach is most likely to help a page rank over time?',
              options: [
                "Answering the searcher's question clearly and accurately, on a fast, usable page",
                'Repeating the main keyword in every sentence',
                'Buying a thousand links from unrelated sites',
              ],
              answer: 0,
              explain:
                'Relevance, quality and usability are what ranking systems reward; stuffing and bought links can hurt.',
            },
            {
              question: 'What is E-E-A-T?',
              options: [
                'A tag you add to your HTML',
                'A paid ranking boost',
                'A free crawling tool',
                "A framework of experience, expertise, authoritativeness and trustworthiness from Google's rater guidelines",
              ],
              answer: 3,
              explain:
                "It is a way of thinking about quality described in Google's guidelines for human raters, not a tag or a single score.",
            },
          ],
        },
        {
          title: 'Search Console basics',
          minutes: 22,
          summary:
            'Google Search Console is a free tool that shows how Google sees your site. Learn to set it up and read its four most useful reports.',
          body: [
            {
              kind: 'p',
              text: 'Guessing how search engines see your site is slow and unreliable. **Google Search Console** is a free tool from Google that shows which searches bring people to your site, which pages are indexed, and what problems Google found. Bing offers a similar free tool called Bing Webmaster Tools. If you do one practical thing after this lesson, set up Search Console.',
            },
            { kind: 'h', text: 'Setting it up' },
            {
              kind: 'p',
              text: 'You add your site as a **property** and prove you own it. There are two property types:',
            },
            {
              kind: 'list',
              items: [
                '**Domain property**: covers every subdomain and both http and https. You verify it by adding a DNS record at your domain provider. This is usually the better choice.',
                '**URL-prefix property**: covers only URLs that start with a specific address. You can verify it in several ways, such as uploading an HTML file or adding a meta tag.',
              ],
            },
            {
              kind: 'p',
              text: 'Data starts collecting after setup, so it is worth doing early. Then submit your sitemap in the Sitemaps section.',
            },
            { kind: 'h', text: 'The Performance report' },
            {
              kind: 'p',
              text: 'This report shows how your site appears in Google Search. It has four key numbers:',
            },
            {
              kind: 'table',
              head: ['Metric', 'Meaning'],
              rows: [
                ['Clicks', 'How many times someone clicked through to your site from a search result'],
                ['Impressions', 'How many times a link to your site appeared in results a user saw or could see'],
                ['CTR', 'Click-through rate: clicks divided by impressions'],
                ['Average position', 'The average top position of your site in results, where 1 is the top'],
              ],
            },
            {
              kind: 'p',
              text: 'You can break these down by query, page, country, device and date. Here is how Leaf & Pot might read it (example numbers): the query "low light plants" has 4,000 impressions, 80 clicks (2% CTR) and an average position of 9. The page is seen but rarely clicked. Position 9 is near the bottom of page one, so improving the content to move up, and writing a more appealing title, are both worth trying.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Look for queries with many impressions and a position between about 5 and 20. These are pages Google already considers relevant, where a better page could bring a noticeable gain. They are often the best quick wins.',
            },
            { kind: 'h', text: 'Page indexing and URL Inspection' },
            {
              kind: 'p',
              text: 'The **Page indexing** report lists how many of your pages are indexed and groups the ones that are not, with a reason for each, such as "Excluded by noindex tag", "Blocked by robots.txt" or "Crawled - currently not indexed". Not every non-indexed URL is a problem: cart pages and filtered duplicates should stay out. Look for important pages in the list.',
            },
            {
              kind: 'p',
              text: 'The **URL Inspection** tool checks a single URL: whether it is indexed, which canonical Google chose, when it was last crawled and whether it is mobile friendly. After fixing a page, you can request indexing from here.',
            },
            { kind: 'h', text: 'Core Web Vitals report' },
            {
              kind: 'p',
              text: 'This report groups your URLs by real-user loading speed, responsiveness and visual stability. We cover these metrics in the Speed and mobile lesson. For now, just know where to find them. The [Search documentation](https://developers.google.com/search/docs) explains every Search Console report in detail.',
            },
          ],
          takeaways: [
            'Search Console is free and shows how Google sees your site.',
            'A domain property, verified by DNS, covers the whole site.',
            'The Performance report shows clicks, impressions, CTR and average position by query and page.',
            'Page indexing and URL Inspection explain why pages are or are not indexed.',
          ],
          exercise: {
            title: 'Module project: audit how one site appears in search',
            steps: [
              'Set up Search Console for a site you control, or ask the owner of a small site for read access. If neither is possible, use the `site:` search and your own browsing to answer as much as you can.',
              'From the Performance report, list the top ten queries by clicks and the top ten pages by impressions.',
              'Find three queries with high impressions and an average position between 5 and 20.',
              'In the Page indexing report, note the main reasons pages are not indexed, and whether any important page is affected.',
              'Use URL Inspection on the homepage and one key page, and record the canonical and last crawl date.',
              'Write a one-page summary: what is working, the three biggest problems and one fix for each.',
            ],
          },
          quiz: [
            {
              question: 'A page has 10,000 impressions and 200 clicks. What is its CTR?',
              options: ['0.2%', '2%', '20%', '50%'],
              answer: 1,
              explain: 'CTR is clicks divided by impressions: 200 / 10,000 = 0.02, or 2%.',
            },
            {
              question:
                'Which Search Console tool tells you whether one specific URL is indexed and which canonical Google chose?',
              options: ['URL Inspection', 'Performance report', 'Sitemaps report'],
              answer: 0,
              explain: 'URL Inspection reports the index status, chosen canonical and crawl details for a single URL.',
            },
          ],
        },
      ],
    },
    // Module 2: Keyword research
    {
      lessons: [
        {
          title: 'Search intent',
          minutes: 16,
          summary: 'Every search has a goal behind it. Matching that goal matters more than matching the exact words.',
          body: [
            {
              kind: 'p',
              text: 'Two searches can share a keyword but want completely different things. "Monstera" alone could mean "show me pictures", "how do I care for it" or "where do I buy one". **Search intent** is the purpose behind a search. If your page does not match the intent, it will struggle to rank, and visitors who land on it will leave.',
            },
            { kind: 'h', text: 'Four common types of intent' },
            {
              kind: 'table',
              head: ['Intent', 'The searcher wants to...', 'Leaf & Pot examples', 'Best page type'],
              rows: [
                [
                  'Informational',
                  'Learn or solve a problem',
                  '"why are my pothos leaves turning yellow"',
                  'Guide or article',
                ],
                [
                  'Commercial',
                  'Compare before buying',
                  '"best plants for a dark bathroom"',
                  'Comparison or list with recommendations',
                ],
                ['Transactional', 'Buy or act now', '"buy snake plant online"', 'Product or category page'],
                ['Navigational', 'Reach a specific site', '"leaf and pot plant shop"', 'Homepage or the specific page'],
              ],
            },
            {
              kind: 'p',
              text: 'These categories overlap, and some searches mix them. That is fine. The point is to ask "what would a perfect result look like for this person?"',
            },
            { kind: 'h', text: 'Let the results page tell you' },
            {
              kind: 'p',
              text: 'The fastest way to check intent is to search the phrase and study what already ranks. Search engines learn from how people interact with results, so the current top results are a strong hint about what searchers want.',
            },
            {
              kind: 'list',
              items: [
                'Are the top results product pages, articles, videos or local map listings?',
                'Are they long guides or short answers?',
                'Is there a box with a direct answer, a "People also ask" list, or shopping results?',
                'Do the titles include words like "best", "how to", "vs" or "price"?',
              ],
            },
            {
              kind: 'p',
              text: 'If you search "best plants for a dark bathroom" and the top ten are all list articles, a product page for one fern is unlikely to rank there, no matter how well you optimize it.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Check results on a phone and in a private browser window. Results can vary by device, location and past searches, so a clean view gives you a fairer picture.',
            },
            { kind: 'h', text: 'Intent and the customer journey' },
            {
              kind: 'p',
              text: 'Intent maps neatly to journey stages. Informational searches often come early, commercial searches during consideration, and transactional searches at the decision stage. A healthy site has pages for each. Leaf & Pot\'s care guides attract people early, its "best plants for..." lists help them compare, and its product pages close the sale. Internal links between them guide visitors along, which we cover in Module 3.',
            },
            { kind: 'h', text: 'When intent is mixed' },
            {
              kind: 'p',
              text: 'Some searches are split: part of the audience wants to learn, part wants to buy. "Monstera" is a good example. In that case the results page often shows a mix of shopping results, care guides and images.',
            },
            {
              kind: 'list',
              items: [
                'Decide which part of the audience you serve best, and build the page for them.',
                'Help the other group with a clear link. A product page can link to a care guide, and a care guide can link to the product.',
                'Recheck the results now and then. Intent for a search can shift over time, for example around seasons or trends.',
              ],
            },
          ],
          takeaways: [
            'Search intent is the goal behind a search, not just its words.',
            'Common intents: informational, commercial, transactional and navigational.',
            'The current results page is your best evidence of intent.',
            'Match the page type and format to the intent, or it will struggle to rank.',
          ],
          exercise: {
            title: 'Label the intent of ten searches',
            steps: [
              'Write ten searches your audience might use, covering early questions to ready-to-buy phrases.',
              'Search each one and note the type of pages in the top five results.',
              'Label each search as informational, commercial, transactional or navigational.',
              'For each, write the type of page you would need to compete.',
              'Mark any search where the results surprised you, and note what you learned.',
            ],
          },
          quiz: [
            {
              question: 'What is the intent of "buy fiddle leaf fig online"?',
              options: ['Informational', 'Navigational', 'Commercial', 'Transactional'],
              answer: 3,
              explain: 'The searcher wants to make a purchase now, which is transactional intent.',
            },
            {
              question: 'What is the most reliable quick way to check the intent of a search?',
              options: [
                'Search it and study the types of pages that currently rank',
                'Count how many words the phrase has',
                'Ask a keyword tool for its search volume',
              ],
              answer: 0,
              explain: 'The current results reflect what search engines have learned people want for that query.',
            },
          ],
        },
        {
          title: 'Finding and grouping keywords',
          minutes: 22,
          summary:
            'Collect the phrases your audience actually uses, then group them so each page targets one topic instead of one word.',
          body: [
            {
              kind: 'p',
              text: 'A **keyword** in SEO is any word or phrase people type into a search engine. Keyword research is the process of discovering those phrases and deciding which ones deserve a page. It starts with your audience, not with a tool.',
            },
            { kind: 'h', text: 'Step 1: brainstorm seed topics' },
            {
              kind: 'p',
              text: 'Seed topics are the broad subjects your business can speak to with authority. List what you sell, the problems your customers have, and the questions your staff answer every week. For Leaf & Pot, seeds might be: low light plants, pet-safe plants, repotting, overwatering, terracotta pots, plant gifts.',
            },
            { kind: 'h', text: 'Step 2: expand into real phrases' },
            {
              kind: 'list',
              items: [
                '**Autocomplete**: start typing a seed into the search box and note the suggestions.',
                '**"People also ask" and related searches**: questions and phrases shown on the results page.',
                '**Search Console**: queries you already appear for, including ones you never targeted.',
                '**Your own data**: site search terms, customer emails, chat logs, reviews.',
                '**Keyword tools**: free and paid tools estimate search volume and difficulty. Treat their numbers as rough estimates, not facts.',
              ],
            },
            {
              kind: 'p',
              text: 'Write every phrase into a spreadsheet with columns for the keyword, the intent and a rough volume if you have one.',
            },
            { kind: 'h', text: 'Short and long-tail keywords' },
            {
              kind: 'p',
              text: 'Short, broad phrases like "plants" are searched a lot but are vague and very competitive. Longer, more specific phrases like "pet safe plants for low light apartment" are each searched less often, but their intent is clearer and they are usually easier to rank for. These are called **long-tail** keywords. Small sites usually win first on the long tail.',
            },
            { kind: 'h', text: 'Step 3: group by topic and intent' },
            {
              kind: 'p',
              text: 'Many phrases mean the same thing to the searcher. They should be covered by one page, not split into several thin ones. A practical test: if two phrases show mostly the same top results, they probably belong on the same page.',
            },
            {
              kind: 'table',
              head: ['Group (page)', 'Keywords in the group', 'Intent'],
              rows: [
                [
                  'Guide: pet-safe houseplants',
                  'pet safe plants; plants safe for cats; non toxic houseplants for dogs',
                  'Informational / commercial',
                ],
                [
                  'Guide: overwatering',
                  'overwatered plant signs; how to save an overwatered plant; yellow leaves overwatering',
                  'Informational',
                ],
                [
                  'Category: low light plants',
                  'low light plants; buy plants for dark rooms; shade tolerant houseplants',
                  'Transactional / commercial',
                ],
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Avoid making several pages that target the same intent, such as "pet safe plants" and "plants safe for pets" as two separate articles. They compete with each other and split your links and signals. One strong page is better.',
            },
            {
              kind: 'p',
              text: "Moz's [Beginner's Guide to SEO](https://moz.com/beginners-guide-to-seo) has a full chapter on keyword research if you want more techniques.",
            },
            { kind: 'h', text: 'Keep the list useful' },
            { kind: 'p', text: 'A keyword list can grow to hundreds of rows quickly. Clean it before grouping:' },
            {
              kind: 'list',
              items: [
                'Remove phrases that do not fit your business, even if they are popular. Leaf & Pot does not sell garden tools, so "best garden shovel" is not for them.',
                "Remove phrases about competitors' brand names unless you have a genuine reason to cover them.",
                'Keep the exact wording customers use, even when it differs from your own terms.',
              ],
            },
          ],
          takeaways: [
            "Start keyword research from your audience's problems, not from a tool.",
            'Use autocomplete, related questions, Search Console and your own customer data.',
            'Long-tail keywords are more specific and often easier for small sites to win.',
            'Group phrases with the same intent into one page.',
          ],
          exercise: {
            title: 'Build a keyword list',
            steps: [
              'Write five to eight seed topics for your chosen site.',
              'For each seed, collect at least five real phrases from autocomplete and related questions.',
              'Add any relevant queries from Search Console if you have access.',
              'Put everything in a spreadsheet with columns: keyword, intent, rough volume (optional), notes.',
              'Group the phrases into page-sized topics, checking a few pairs by comparing their results pages.',
            ],
          },
          quiz: [
            {
              question: 'Which is a long-tail keyword?',
              options: ['plants', 'pots', 'self watering pot for small succulents', 'garden'],
              answer: 2,
              explain: 'It is longer and more specific, with a clear intent and usually less competition.',
            },
            {
              question: 'Two phrases show nearly the same top results. What should you usually do?',
              options: [
                'Write a separate page for each phrase',
                'Cover both phrases on one page',
                'Ignore both phrases',
              ],
              answer: 1,
              explain:
                'Shared results mean shared intent, so one page should cover both instead of two pages competing.',
            },
          ],
        },
        {
          title: 'Choosing what to write first',
          minutes: 18,
          summary:
            'You cannot create every page at once. A simple scoring method helps you pick the pages with the best balance of value, effort and chance of success.',
          body: [
            {
              kind: 'p',
              text: 'After keyword research you may have dozens of topic groups. Most small teams can create or improve a few pages a month. Prioritizing well is the difference between seeing results in a few months and wasting a year on pages that never rank.',
            },
            { kind: 'h', text: 'Four questions for each topic' },
            {
              kind: 'list',
              ordered: true,
              items: [
                '**Business value**: if this page ranked, would the visitors be likely to buy, subscribe or come back? A guide to "how to save an overwatered plant" fits a plant shop well. A guide to "history of botany" does not.',
                '**Demand**: do enough people search for this group? Rough volumes are fine.',
                '**Competition**: who ranks now? If the results are all huge, well-known sites with excellent pages, it will be hard. If they include forums, old posts or thin pages, there is room.',
                '**Effort**: can you make the best page on this topic with what you have? Do you need photos, expertise, a new product?',
              ],
            },
            { kind: 'h', text: 'A simple scoring table' },
            {
              kind: 'p',
              text: 'Score each from 1 (low) to 3 (high). For competition and effort, a high score means easy. Add them up. Here is an example for Leaf & Pot:',
            },
            {
              kind: 'table',
              head: ['Topic', 'Value', 'Demand', 'Competition (3 = easy)', 'Effort (3 = easy)', 'Total'],
              rows: [
                ['Low light plants category', '3', '3', '1', '3', '10'],
                ['Pet-safe houseplants guide', '3', '2', '2', '2', '9'],
                ['Overwatering guide', '2', '3', '2', '3', '10'],
                ['Terracotta vs plastic pots', '2', '1', '3', '3', '9'],
                ['History of houseplants', '1', '1', '2', '1', '5'],
              ],
            },
            {
              kind: 'p',
              text: 'The total is a guide, not a verdict. Use your judgment to break ties. Here the low light category has the highest value and is the page that makes sales, so it goes first even though competition is tough.',
            },
            { kind: 'h', text: 'Improve before you create' },
            {
              kind: 'p',
              text: 'Check your existing pages before writing new ones. A page that already ranks around position 8 to 15 for a valuable query is often faster to improve than a new page is to build from nothing. Search Console shows you these pages.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Mix quick wins and long-term bets. A plan with only easy, low-value topics will not grow the business. A plan with only hard topics will show nothing for months and the team may give up.',
            },
            { kind: 'h', text: 'Turning the list into a keyword map' },
            {
              kind: 'p',
              text: 'A **keyword map** assigns each topic group to exactly one URL, either existing or planned. It stops two pages from targeting the same intent and gives writers a clear brief. Each row lists the URL, the main keyword, supporting keywords, intent and status.',
            },
            { kind: 'h', text: 'Revisit the order' },
            {
              kind: 'p',
              text: 'Priorities are not set in stone. Review your list every month or two. A competitor may publish a strong page, a product may sell out, or Search Console may reveal a query you are already close to winning. Move topics up or down as you learn.',
            },
            {
              kind: 'p',
              text: 'Keep a short note next to each decision, such as "chosen first because it supports our best-selling category". When you review results later, the notes show whether your reasoning held up.',
            },
          ],
          takeaways: [
            'Prioritize topics by business value, demand, competition and effort.',
            'A simple score helps, but use judgment to break ties.',
            'Improving pages that already rank on page one or two is often fastest.',
            'A keyword map gives each topic one URL so pages do not compete.',
          ],
          exercise: {
            title: 'Module project: a keyword map for ten pages',
            steps: [
              'Take your grouped keywords from the previous lesson and pick the ten most promising groups.',
              'Score each on value, demand, competition and effort, and sort by total.',
              'For each group, decide one URL: an existing page to improve or a new page to create.',
              'Fill in a table with columns: URL, main keyword, supporting keywords, intent, page type, status (improve / new).',
              'Check that no two rows target the same intent.',
              'Mark the top three you would work on first and write one sentence on why for each.',
            ],
          },
          quiz: [
            {
              question: 'Which topic is likely the best first choice for a small plant shop?',
              options: [
                'A broad "plants" page competing with huge sites',
                'A history of botany article',
                'A topic with high business value and moderate competition',
                'A topic with no searches at all',
              ],
              answer: 2,
              explain: 'Good first topics bring visitors who might buy and have a realistic chance of ranking.',
            },
            {
              question: 'What does a keyword map do?',
              options: [
                'Assigns each topic group to one URL so pages do not compete with each other',
                'Shows where your customers live',
                'Lists every word on a page',
              ],
              answer: 0,
              explain: 'It connects topics to pages one to one, giving clear targets and avoiding overlap.',
            },
          ],
        },
      ],
    },
    // Module 3: On-page and technical SEO
    {
      lessons: [
        {
          title: 'Titles, headings and descriptions',
          minutes: 20,
          summary:
            'The title, meta description and headings shape how a page looks in results and how easily people and search engines understand it.',
          body: [
            {
              kind: 'p',
              text: 'When your page appears in search results, the searcher sees a **title link**, the URL and a short **snippet** of text. On the page itself, headings tell readers what each section covers. Getting these right is one of the simplest, highest-value SEO tasks you can do.',
            },
            { kind: 'h', text: 'The title element' },
            {
              kind: 'p',
              text: 'The `<title>` element in the HTML head is the main source search engines use for the title link. A good title is unique to the page, describes its content accurately and is concise.',
            },
            {
              kind: 'code',
              lang: 'html',
              caption: 'Example title for a Leaf & Pot category page',
              code: `<title>Low Light Plants: 30 Easy Houseplants for Dark Rooms | Leaf &amp; Pot</title>`,
            },
            {
              kind: 'list',
              items: [
                'Put the main topic near the start.',
                'Make it specific and appealing: a reason to click, not a list of keywords.',
                'Keep it reasonably short. There is no fixed character limit, but long titles are cut off in results based on display width.',
                'Add the brand at the end if it fits.',
                'Give every page its own title. Duplicate titles make pages hard to tell apart.',
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Google may show a different title link than the one you wrote, for example if your title is very long, stuffed with keywords or does not match the page. Clear, accurate titles are the best way to keep yours.',
            },
            { kind: 'h', text: 'The meta description' },
            {
              kind: 'p',
              text: 'The meta description is a short summary in the HTML head. Google does not use it as a ranking signal, but it may show it as the snippet, which affects whether people click. It also often uses text from the page instead, depending on the search.',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<meta name="description" content="Plants that thrive in dark rooms and north-facing windows, from snake plants to ZZ plants. Care tips for each, and free delivery on orders over $50.">`,
            },
            {
              kind: 'p',
              text: "Write it for humans: summarize what the page offers and why it is worth the click. Make each page's description unique. (The delivery offer here is part of the example, not a real offer.)",
            },
            { kind: 'h', text: 'Headings' },
            {
              kind: 'p',
              text: 'Headings (`<h1>` to `<h6>`) give a page structure. Readers scan them to find what they need, and search engines use them to understand topics. A common, sensible pattern is one `<h1>` describing the whole page, `<h2>`s for main sections and `<h3>`s for subsections.',
            },
            {
              kind: 'code',
              lang: 'html',
              caption: 'Outline of a care guide',
              code: `<h1>How to Save an Overwatered Plant</h1>
  <h2>Signs your plant has too much water</h2>
  <h2>Step-by-step rescue</h2>
    <h3>1. Stop watering and check the roots</h3>
    <h3>2. Repot into dry soil if roots are rotting</h3>
  <h2>How to water correctly from now on</h2>`,
            },
            {
              kind: 'p',
              text: 'Headings should describe what follows, in the words readers use. Do not pick heading levels just to change text size; that is a job for CSS.',
            },
            {
              kind: 'p',
              text: "The [SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide) gives Google's own advice on titles and snippets.",
            },
          ],
          takeaways: [
            'Write a unique, accurate, concise title for every page, with the topic near the start.',
            'Google may rewrite titles that are too long, stuffed or inaccurate.',
            'Meta descriptions are not a ranking signal but can win clicks.',
            'Use headings to structure content for readers, typically one h1 and logical h2/h3 sections.',
          ],
          exercise: {
            title: 'Rewrite three titles and descriptions',
            steps: [
              'Pick three pages from your keyword map.',
              "Write down each page's current title and meta description (view the page source or use an SEO browser extension).",
              'Rewrite each title so the main topic comes first and it gives a reason to click.',
              "Rewrite each meta description in one or two sentences that summarize the page's value.",
              'Write a heading outline (h1, h2, h3) for one of the pages and check it reads well on its own.',
            ],
          },
          quiz: [
            {
              question: 'Which statement about meta descriptions is correct?',
              options: [
                'They are a strong ranking signal',
                'Google always shows them exactly as written',
                'They must contain the keyword five times',
                'They are not a ranking signal but can influence clicks as the snippet',
              ],
              answer: 3,
              explain: 'Google uses them as one possible snippet source; good snippets help people choose your result.',
            },
            {
              question: 'Which title is best for a page about pet-safe houseplants?',
              options: [
                'Home | Leaf & Pot',
                'Pet-Safe Houseplants: 20 Plants Safe for Cats and Dogs | Leaf & Pot',
                'plants pets plants safe pets cats dogs plants plants',
              ],
              answer: 1,
              explain: 'It is specific, accurate, readable and puts the topic first, without stuffing keywords.',
            },
          ],
        },
        {
          title: 'Internal links',
          minutes: 16,
          summary:
            'Links between your own pages help visitors find their way and help search engines discover and understand your content.',
          body: [
            {
              kind: 'p',
              text: 'An **internal link** is a link from one page on your site to another page on the same site. Your menu, footer, breadcrumbs and the links inside your articles are all internal links. They are fully under your control, which makes them one of the most underused tools in SEO.',
            },
            { kind: 'h', text: 'Why internal links matter' },
            {
              kind: 'list',
              items: [
                '**Discovery**: crawlers follow links. A page with no internal links pointing to it (an orphan page) may never be found.',
                '**Context**: the text of a link tells search engines what the target page is about.',
                '**Importance**: pages that many other pages link to look more important within your site.',
                '**Visitors**: good links lead readers to the next helpful step, from a care guide to the right product.',
              ],
            },
            { kind: 'h', text: 'Anchor text' },
            {
              kind: 'p',
              text: 'The clickable words of a link are its **anchor text**. Make them describe the target page. Generic text like "click here" tells neither readers nor search engines anything.',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<!-- Vague -->
<p>For plants that cope with dark rooms, <a href="/low-light-plants">click here</a>.</p>

<!-- Descriptive -->
<p>If your room is dark, start with our <a href="/low-light-plants">low light plants</a>.</p>`,
            },
            {
              kind: 'p',
              text: 'Keep anchor text natural. You do not need the exact keyword every time, and writing the same exact phrase on every link looks forced.',
            },
            { kind: 'h', text: 'A structure that makes sense' },
            {
              kind: 'p',
              text: 'A simple, healthy structure for Leaf & Pot looks like this:',
            },
            {
              kind: 'list',
              items: [
                'The homepage links to the main categories (Low light plants, Pet-safe plants, Pots, Care guides).',
                'Each category links to its products and to its most useful guides.',
                'Each guide links to the products and categories it mentions, and to related guides.',
                'Breadcrumbs (Home > Plants > Low light plants > Snake plant) show where a page sits.',
              ],
            },
            {
              kind: 'p',
              text: 'This creates **topic clusters**: a main page on a broad topic linked with several pages on narrower topics, all linking back to it. For example, a "Houseplant care" hub links to guides on watering, light, repotting and pests, and each guide links back to the hub.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Every time you publish a new page, add links to it from two or three existing, relevant pages. New pages with no links in are easy to forget, for both visitors and crawlers.',
            },
            { kind: 'h', text: 'Common problems' },
            {
              kind: 'table',
              head: ['Problem', 'Fix'],
              rows: [
                [
                  'Orphan pages with no internal links',
                  'Link them from relevant pages, or remove them if they are not needed',
                ],
                ['Broken links (404 errors)', 'Update the link or redirect the old URL'],
                ['Important pages buried many clicks deep', 'Link to them from the menu, categories or popular guides'],
                ['Links that only work with JavaScript clicks', 'Use normal `<a href>` links that crawlers can follow'],
              ],
            },
          ],
          takeaways: [
            'Internal links help crawlers discover pages and help visitors take the next step.',
            'Use descriptive, natural anchor text instead of "click here".',
            'Organize content into clear categories and topic clusters.',
            'Link to every new page from a few existing relevant pages.',
          ],
          exercise: {
            title: 'Plan internal links for one cluster',
            steps: [
              'Pick one main topic from your keyword map to be a hub page.',
              'List three to six related pages that should be part of its cluster.',
              'Draw (on paper or in a doc) which page links to which, with the anchor text for each link.',
              'Check the real site: do these links exist? Mark the missing ones.',
              'Find one orphan or hard-to-reach important page and decide where to link it from.',
            ],
          },
          quiz: [
            {
              question: 'Which anchor text is best for a link to a repotting guide?',
              options: ['click here', 'read more', 'how to repot a houseplant', 'this'],
              answer: 2,
              explain: 'Descriptive anchor text tells both readers and search engines what the linked page is about.',
            },
            {
              question: 'What is an orphan page?',
              options: [
                'A page with no internal links pointing to it',
                'A page with no images',
                'A page written by a guest author',
              ],
              answer: 0,
              explain: 'Without links in, visitors and crawlers have little or no way to find the page.',
            },
          ],
        },
        {
          title: 'Speed and mobile',
          minutes: 22,
          summary:
            'Most searches happen on phones, and slow, jumpy pages frustrate people. Learn the Core Web Vitals and the most common fixes.',
          body: [
            {
              kind: 'p',
              text: "Google uses **mobile-first indexing**: it mainly uses the mobile version of a page's content for indexing and ranking. On top of that, a slow or awkward mobile page loses visitors no matter where it ranks. Speed and mobile usability are part of page experience, which search engines reward and users notice.",
            },
            { kind: 'h', text: 'Mobile basics' },
            {
              kind: 'list',
              items: [
                'Use a **responsive design** that adapts to the screen, with the same content on mobile and desktop.',
                'Include the viewport meta tag so phones do not show a zoomed-out desktop page.',
                'Use readable text sizes and buttons large enough to tap.',
                'Avoid popups that cover the main content when someone arrives from search.',
              ],
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<meta name="viewport" content="width=device-width, initial-scale=1">`,
            },
            { kind: 'h', text: 'Core Web Vitals' },
            {
              kind: 'p',
              text: 'Core Web Vitals are three metrics Google uses to measure real-world user experience. They are measured from real Chrome users where enough data exists, and a page is considered "good" when at least 75% of visits meet the threshold.',
            },
            {
              kind: 'table',
              head: ['Metric', 'What it measures', 'Good'],
              rows: [
                [
                  'LCP (Largest Contentful Paint)',
                  'How long until the main content (often a hero image or heading) appears',
                  '2.5 seconds or less',
                ],
                [
                  'INP (Interaction to Next Paint)',
                  'How quickly the page responds to taps, clicks and key presses',
                  '200 milliseconds or less',
                ],
                ['CLS (Cumulative Layout Shift)', 'How much the layout jumps around while loading', '0.1 or less'],
              ],
            },
            {
              kind: 'p',
              text: "You can see your site's field data in the Core Web Vitals report in Search Console, and test individual pages with tools such as Google's PageSpeed Insights or the Lighthouse panel in Chrome DevTools.",
            },
            { kind: 'h', text: 'Common fixes' },
            {
              kind: 'table',
              head: ['Problem', 'Typical cause', 'Fix'],
              rows: [
                [
                  'Slow LCP',
                  'Huge product photos',
                  'Resize images, use modern formats like WebP or AVIF, serve the right size per screen',
                ],
                [
                  'Slow LCP',
                  'Slow server or heavy page builder',
                  'Use caching, a CDN, and remove unused plugins and scripts',
                ],
                [
                  'Poor INP',
                  'Too much JavaScript running at once',
                  'Remove unneeded scripts, delay non-essential ones, break up long tasks',
                ],
                [
                  'High CLS',
                  'Images and ads without set sizes',
                  'Set width and height on images and reserve space for embeds',
                ],
                [
                  'High CLS',
                  'Late-loading banners pushing content down',
                  'Reserve space or show them without moving existing content',
                ],
              ],
            },
            {
              kind: 'code',
              lang: 'html',
              caption: 'An image with set dimensions and lazy loading (for images below the fold)',
              code: `<img src="/img/snake-plant-800.webp"
     srcset="/img/snake-plant-400.webp 400w, /img/snake-plant-800.webp 800w"
     sizes="(max-width: 600px) 400px, 800px"
     width="800" height="800"
     alt="Snake plant in a white ceramic pot"
     loading="lazy">`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Do not lazy-load the main image at the top of the page. It delays the largest element and makes LCP worse. Lazy loading is for images further down.',
            },
            {
              kind: 'p',
              text: 'Keep perspective: page experience matters, but a fast page with weak content will not beat a slightly slower page that answers the question far better. Fix the big problems, then return to content. The [Search documentation](https://developers.google.com/search/docs) covers page experience and Core Web Vitals in detail.',
            },
          ],
          takeaways: [
            'Google mainly uses the mobile version of pages for indexing and ranking.',
            'Core Web Vitals: LCP (loading), INP (responsiveness) and CLS (visual stability).',
            'Good thresholds: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1.',
            'Most fixes are about images, scripts and reserving space for content.',
          ],
          exercise: {
            title: 'Test and fix one page',
            steps: [
              'Open an important page of your chosen site on your own phone and note anything slow, small or jumpy.',
              'Run it through PageSpeed Insights or Lighthouse and record LCP, INP (or Total Blocking Time in lab tests) and CLS.',
              'Identify the largest element and check its file size.',
              'List the top three fixes the tool suggests and say which you could do yourself.',
              'If you can, apply one fix and test again.',
            ],
          },
          quiz: [
            {
              question: 'Which Core Web Vital measures how much the layout shifts while loading?',
              options: ['LCP', 'INP', 'CLS'],
              answer: 2,
              explain: 'Cumulative Layout Shift measures unexpected movement of content on the page.',
            },
            {
              question: 'What is a common fix for a slow Largest Contentful Paint caused by a big hero photo?',
              options: [
                'Add more JavaScript',
                'Resize and compress the image and serve a modern format',
                'Lazy-load the hero image',
                'Remove the page title',
              ],
              answer: 1,
              explain: 'Smaller, well-compressed images load faster; lazy-loading the hero would delay it further.',
            },
          ],
        },
        {
          title: 'Structured data',
          minutes: 20,
          summary:
            'Structured data describes your page in a standard format, so search engines can understand it precisely and may show richer results.',
          body: [
            {
              kind: 'p',
              text: 'Search engines are good at reading pages, but they still have to guess. Is "$24" the price of the plant or the pot? Is "4.6" a rating? **Structured data** removes the guessing by labeling information in a standard format. In return, eligible pages may appear as **rich results**: listings with extras like price, availability, star ratings or breadcrumbs.',
            },
            { kind: 'h', text: 'Schema.org and JSON-LD' },
            {
              kind: 'p',
              text: 'The shared vocabulary is called **Schema.org**. It defines types such as Product, Article, Recipe, LocalBusiness and BreadcrumbList, each with properties. Google recommends adding it as **JSON-LD**, a block of JSON inside a script tag, which keeps it separate from your visible HTML.',
            },
            {
              kind: 'code',
              lang: 'html',
              caption: 'Example Product markup for a Leaf & Pot product (example data)',
              code: `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Product",
  "name": "Snake Plant 'Laurentii' in 14 cm pot",
  "image": "https://leafandpot.example/img/snake-plant-800.webp",
  "description": "A hardy, low light houseplant with upright striped leaves.",
  "sku": "LP-SNAKE-14",
  "brand": { "@type": "Brand", "name": "Leaf & Pot" },
  "offers": {
    "@type": "Offer",
    "url": "https://leafandpot.example/plants/snake-plant-laurentii",
    "priceCurrency": "USD",
    "price": "24.00",
    "availability": "https://schema.org/InStock"
  }
}
</script>`,
            },
            { kind: 'h', text: 'Rules that matter' },
            {
              kind: 'list',
              items: [
                '**Mark up only what is visible on the page.** The price and name in the markup must match what visitors see.',
                "**Be truthful.** Adding fake reviews or ratings to markup breaks Google's guidelines and can lead to a manual action that removes rich results.",
                '**Use the right type.** A care guide is an Article, not a Product.',
                "**Follow the specific requirements.** Each rich result type has required and recommended properties, listed in Google's documentation.",
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Valid structured data makes a page eligible for rich results; it does not guarantee them, and it is not a direct shortcut to higher rankings. Google also changes which rich result types it shows over time, so check the current documentation before investing in a type.',
            },
            { kind: 'h', text: 'Which types to start with' },
            {
              kind: 'table',
              head: ['Page', 'Useful type', 'Possible benefit'],
              rows: [
                ['Product pages', 'Product with Offer', 'Price and availability in results'],
                ['Every page with breadcrumbs', 'BreadcrumbList', 'A readable path instead of a raw URL'],
                ['Blog posts and guides', 'Article', 'Clearer understanding of title, author and dates'],
                ['A physical shop', 'LocalBusiness', 'Clear business details such as address and hours'],
                ['The whole site', 'Organization', 'Helps search engines understand your name and logo'],
              ],
            },
            { kind: 'h', text: 'Testing' },
            {
              kind: 'p',
              text: "Test your markup before and after publishing. Google's Rich Results Test shows which rich results a page is eligible for and lists errors. After publishing, Search Console shows reports for detected structured data types with errors and warnings. Details for every supported type are in the [Search documentation](https://developers.google.com/search/docs).",
            },
            {
              kind: 'p',
              text: 'Most site builders and e-commerce platforms add basic Product and Breadcrumb markup automatically. Check what yours already does before writing markup by hand.',
            },
          ],
          takeaways: [
            'Structured data labels page content in the Schema.org vocabulary.',
            'Google recommends JSON-LD in a script tag.',
            'Markup must match visible content and be truthful.',
            'It can make pages eligible for rich results but guarantees nothing.',
            'Test with the Rich Results Test and monitor in Search Console.',
          ],
          exercise: {
            title: 'Module project: an on-page checklist applied to one page',
            steps: [
              'Write a checklist covering: unique title, meta description, one clear h1, logical headings, descriptive internal links in and out, mobile layout, Core Web Vitals, image sizes and alt text, structured data.',
              'Pick one important page from your keyword map.',
              'Go through the checklist and mark each item as pass, fail or not applicable, with a short note.',
              'Write the JSON-LD you would add (or check the existing markup) and run it through the Rich Results Test.',
              'List the fixes in order of impact and effort.',
              'Apply at least two fixes if you can, and record the before and after.',
            ],
          },
          quiz: [
            {
              question: 'What format does Google recommend for structured data?',
              options: ['JSON-LD', 'Meta keywords', 'Hidden text in the footer', 'A PDF attachment'],
              answer: 0,
              explain: 'Google recommends JSON-LD because it is easy to add and maintain separately from visible HTML.',
            },
            {
              question: 'Your Product markup is valid. What happens next?',
              options: [
                'The page is guaranteed a top-three ranking',
                'Rich results always appear within a day',
                'The page becomes eligible for rich results, but they are not guaranteed',
              ],
              answer: 2,
              explain: 'Valid markup makes rich results possible; Google decides whether to show them.',
            },
          ],
        },
      ],
    },
    // Module 4: Content that lasts
    {
      lessons: [
        {
          title: 'Briefs and outlines',
          minutes: 18,
          summary:
            'A content brief turns a keyword into a clear plan for a page. It saves time, keeps quality consistent and makes it easier to work with other writers.',
          body: [
            {
              kind: 'p',
              text: 'Many weak pages come from starting to write with only a keyword in mind. A **content brief** is a short document that says what the page is for, who it is for and what it must cover. It takes about 30 minutes and saves hours of rewriting. If you work with freelancers or teammates, it is essential.',
            },
            { kind: 'h', text: 'What goes into a brief' },
            {
              kind: 'code',
              lang: 'text',
              caption: 'Content brief template',
              code: `Working title:
URL:
Main keyword and supporting keywords:
Search intent (and page type):
Reader: who they are and what they want to achieve
The one question this page must answer:
What the top results do well / what they miss:
Our angle (why ours will be more helpful):
Outline (H1, H2s, H3s):
Must include (facts, examples, photos, products to link):
Internal links in and out:
Call to action:
Length guide (only as a rough guide):`,
            },
            { kind: 'h', text: 'Finding your angle' },
            {
              kind: 'p',
              text: 'Before writing, read the current top results for your main keyword. Note what they all cover; readers will expect that too. Then look for gaps. Your **angle** is what makes your page more useful: first-hand experience, better photos, a clearer step-by-step, a tool or checklist, or honest advice others avoid.',
            },
            {
              kind: 'p',
              text: 'For Leaf & Pot\'s overwatering guide, most top results might list generic symptoms. An angle could be photos from their own greenhouse showing each stage of root rot, and a simple "finger test" checklist for when to water.',
            },
            { kind: 'h', text: 'A worked outline' },
            {
              kind: 'code',
              lang: 'text',
              caption: 'Example outline for "How to save an overwatered plant"',
              code: `H1: How to Save an Overwatered Plant (Step by Step)
Intro: 2-3 sentences. Yes, most overwatered plants can be
  saved if you act early. What this guide covers.
H2: Is it overwatering? 5 signs to check
  - Yellow lower leaves, soft stems, wet soil days later...
  - Photo: healthy vs rotting roots (own photos)
H2: Step-by-step rescue
  H3: 1. Stop watering and move to bright, indirect light
  H3: 2. Check the roots
  H3: 3. Trim rotten roots and repot in fresh, dry mix
  H3: 4. Wait before watering again
H2: How to water correctly from now on
  - The finger test checklist
H2: Plants that forgive overwatering less (and more)
  - Link: pet-safe plants guide, low light plants category
CTA: Pots with drainage holes (link to pots category)`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Answer the main question near the top. If someone searches "can an overwatered plant be saved?", say "Often, yes, if you act early" in the first lines, then explain how. Burying the answer under a long intro frustrates readers.',
            },
            { kind: 'h', text: 'About length' },
            {
              kind: 'p',
              text: "There is no ideal word count for ranking. A page should be as long as it needs to fully answer the question and no longer. A store opening hours page needs a few lines. A complete repotting guide may need much more. Use the brief's length guide to plan effort, not as a target to pad toward.",
            },
          ],
          takeaways: [
            'A brief defines the purpose, reader, intent, angle and outline before writing.',
            'Study the top results to see what readers expect and what is missing.',
            'Your angle is what makes your page more helpful than the rest.',
            'Answer the main question early; length should follow the need, not a target.',
          ],
          exercise: {
            title: 'Write a brief for your top page',
            steps: [
              'Take the highest-priority new page from your keyword map.',
              'Read the top five results and list what they all cover and what they miss.',
              'Write your angle in one sentence.',
              'Fill in the full brief template, including an H1/H2/H3 outline.',
              'Ask someone else to read the brief and tell you what the page will be about. If they cannot, sharpen it.',
            ],
          },
          quiz: [
            {
              question: 'What is the "angle" in a content brief?',
              options: [
                'The number of words the page must have',
                'What will make your page more helpful than the existing results',
                'The color scheme of the page',
                'The keyword density target',
              ],
              answer: 1,
              explain: 'The angle is your reason to exist in the results: the extra value you bring.',
            },
            {
              question: 'How long should a page be to rank well?',
              options: [
                'Exactly 2,000 words',
                'As short as possible, always under 300 words',
                'As long as needed to fully answer the question, and no longer',
              ],
              answer: 2,
              explain: 'There is no ideal word count; the right length depends on what the reader needs.',
            },
          ],
        },
        {
          title: 'Writing for people first',
          minutes: 20,
          summary:
            'Search engines aim to reward content made to help people, not content made to game rankings. Learn what that means in practice when you write.',
          body: [
            {
              kind: 'p',
              text: 'Google describes the content it wants to reward as **helpful, reliable, people-first content**: made mainly to benefit people, not mainly to attract search visits. This lesson turns that idea into concrete writing habits.',
            },
            { kind: 'h', text: 'People-first or search-first?' },
            {
              kind: 'table',
              head: ['People-first signs', 'Search-first warning signs'],
              rows: [
                [
                  'You would create it even if search did not exist, because customers ask for it',
                  'It exists only because a keyword tool showed volume',
                ],
                [
                  'It shows first-hand experience or real expertise',
                  'It summarizes what others said without adding anything',
                ],
                [
                  'A reader finishes it with their question answered',
                  'A reader needs to search again for a better answer',
                ],
                ["It fits your site's main topic and audience", 'It covers trending topics unrelated to your business'],
                ['Length follows the need', 'It is padded to hit a word count'],
              ],
            },
            { kind: 'h', text: 'Writing habits that help' },
            {
              kind: 'list',
              items: [
                '**Lead with the answer.** Put the key point in the first paragraph.',
                '**Use short paragraphs and clear headings.** Most readers scan before they read.',
                '**Be specific.** "Water when the top 3 cm of soil is dry" beats "water when needed".',
                '**Show experience.** Use your own photos, results and mistakes, and say what you tried.',
                '**Use lists and tables** for steps and comparisons.',
                '**Write in plain language.** Explain terms when you first use them.',
              ],
            },
            {
              kind: 'p',
              text: 'Here is the same paragraph written two ways. Notice how the second one answers faster and gives the reader something to do.',
            },
            {
              kind: 'code',
              lang: 'text',
              code: `Before:
In today's world, many plant lovers want to know about
watering, which is an important topic for indoor plants
and their care needs in the home environment.

After:
Most houseplants die from too much water, not too little.
Before you water, push a finger into the soil. If the top
3 cm feel damp, wait a few days and check again.`,
            },
            { kind: 'h', text: 'Trust signals' },
            {
              kind: 'p',
              text: 'Readers and search engines both want to know who is behind the content. Show it clearly:',
            },
            {
              kind: 'list',
              items: [
                'An author name and a short bio that explains their relevant experience.',
                'A clear "About us" page and contact details.',
                'Dates that reflect real updates.',
                'Sources for any facts that are not common knowledge.',
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Using AI tools to help write is not against Google\'s guidelines in itself; what matters is whether the result is helpful and accurate. But mass-producing pages mainly to manipulate rankings, with or without AI, is treated as spam ("scaled content abuse"). Always have a knowledgeable person check facts and add real experience.',
            },
            { kind: 'h', text: 'Call to action, gently' },
            {
              kind: 'p',
              text: "A helpful guide can still lead to a sale. Place calls to action where they serve the reader: after explaining that pots need drainage, linking to pots with drainage holes is helpful. A popup asking for an email before they have read a line is not. Google's [SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide) and the [Search documentation](https://developers.google.com/search/docs) both have sections on creating helpful content.",
            },
          ],
          takeaways: [
            'Create content mainly to help people, not mainly to attract search visits.',
            'Lead with the answer, be specific and use scannable structure.',
            'Show real experience and make clear who wrote the content.',
            'AI-assisted content is judged on helpfulness; mass-produced pages made to game rankings count as spam.',
          ],
          exercise: {
            title: 'Write and edit one section',
            steps: [
              'Using your brief from the previous lesson, write the introduction and the first H2 section.',
              'Check that the main question is answered in the first two or three sentences.',
              'Find every vague phrase and replace it with something specific.',
              'Add one element of first-hand experience: a photo, a result, a mistake you learned from.',
              'Read it aloud and cut any sentence that does not help the reader.',
            ],
          },
          quiz: [
            {
              question: 'Which is a sign of people-first content?',
              options: [
                'The reader finishes with their question answered and does not need to search again',
                'It was padded to reach 3,000 words',
                'It covers a trending topic unrelated to your business',
                'It repeats the keyword in every heading',
              ],
              answer: 0,
              explain:
                'Helpful content satisfies the reader; the other options are signs of content made for search engines.',
            },
            {
              question: "What is Google's general position on AI-assisted content?",
              options: [
                'All AI-assisted content is removed from results',
                'AI content always ranks higher',
                'It is judged on helpfulness and quality, but mass-producing pages to manipulate rankings is spam',
                'It must be labeled with a special tag to be indexed',
              ],
              answer: 2,
              explain: 'The focus is on the quality and purpose of content, not just how it was produced.',
            },
          ],
        },
        {
          title: 'Updating old content',
          minutes: 18,
          summary:
            'Content goes stale. A regular review to update, merge or remove old pages often brings faster results than writing new ones.',
          body: [
            {
              kind: 'p',
              text: 'A page you published two years ago may have outdated prices, broken links, products you no longer sell, or advice that has changed. Meanwhile competitors publish better pages. Updating content is less exciting than creating new pages, but it often gives a faster return, because the page already exists, is indexed and may already have links.',
            },
            { kind: 'h', text: 'Run a content audit' },
            {
              kind: 'p',
              text: 'Once or twice a year, list your content pages in a spreadsheet with a few numbers from Search Console and your analytics: clicks, impressions, average position and conversions over the last 12 months. Then give each page one of four decisions.',
            },
            {
              kind: 'table',
              head: ['Decision', 'When', 'Leaf & Pot example'],
              rows: [
                [
                  'Keep',
                  'Performing well and still accurate',
                  'Snake plant care guide: steady clicks, advice unchanged',
                ],
                [
                  'Update',
                  'Valuable topic but outdated, thin or slipping in position',
                  'Best low light plants list: includes plants no longer stocked',
                ],
                [
                  'Merge',
                  'Two or more pages cover the same intent',
                  '"Pet safe plants" and "plants safe for cats" posts',
                ],
                [
                  'Remove',
                  'No value, no traffic, no links, and not needed',
                  'A post about a one-time sale from three years ago',
                ],
              ],
            },
            { kind: 'h', text: 'What a real update looks like' },
            {
              kind: 'list',
              items: [
                'Check every fact, price, product and step. Fix what changed.',
                'Re-read the current top results. Add anything important your page now misses.',
                'Improve the answer at the top and the structure if it is hard to scan.',
                'Replace broken links and add internal links to newer pages.',
                'Refresh images if they are low quality or show old products.',
                'Review the title and meta description against the queries the page actually gets in Search Console.',
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Do not just change the date to make a page look fresh. Changing the "last updated" date without meaningful changes misleads readers and does not help. Update the date when you actually update the content.',
            },
            { kind: 'h', text: 'Merging and removing safely' },
            {
              kind: 'p',
              text: 'When you merge pages, keep the strongest URL, move the best content from the others into it, then add a **301 redirect** (a permanent redirect) from each old URL to the kept one. This sends visitors and most link value to the right place. Update internal links to point directly at the new URL.',
            },
            {
              kind: 'code',
              lang: 'text',
              caption: 'Example redirect plan (old URL -> kept URL)',
              code: `/blog/plants-safe-for-cats  -> 301 -> /guides/pet-safe-houseplants
/blog/pet-friendly-plants    -> 301 -> /guides/pet-safe-houseplants
/blog/2023-spring-sale       -> 410 (gone, no replacement)`,
            },
            {
              kind: 'p',
              text: 'When you remove a page with no replacement, returning a 404 or 410 status is fine. If an old page has useful links from other sites, consider redirecting it to the most relevant page instead. Avoid redirecting everything to the homepage; Google may treat such redirects as soft 404s.',
            },
            {
              kind: 'p',
              text: 'Keep the same URL when you update a page. Changing URLs without redirects is one of the easiest ways to lose search traffic. The [Search documentation](https://developers.google.com/search/docs) explains redirects and site moves in detail.',
            },
          ],
          takeaways: [
            'Updating existing pages often brings faster results than writing new ones.',
            'Audit content regularly and decide: keep, update, merge or remove.',
            'A real update checks facts, adds missing value and fixes links.',
            'When merging, use 301 redirects from old URLs to the kept page.',
            'Keep URLs stable and only change dates when the content really changes.',
          ],
          exercise: {
            title: 'Audit ten pages',
            steps: [
              'List ten content pages from your chosen site in a spreadsheet.',
              'Add 12-month clicks, impressions and average position from Search Console (or estimate importance if you have no access).',
              'Mark each page Keep, Update, Merge or Remove, with a one-line reason.',
              'For one Update page, write a list of specific changes.',
              'For any Merge or Remove page, write the redirect plan.',
            ],
          },
          quiz: [
            {
              question: 'You combine two articles on the same topic into one. What should happen to the old URL?',
              options: [
                'Leave it live with the old content',
                'Delete it and let visitors see an error',
                'Add a 301 redirect to the kept page',
                'Redirect it to the homepage',
              ],
              answer: 2,
              explain: 'A permanent redirect sends visitors and most link value to the page that now covers the topic.',
            },
            {
              question: 'Which is a meaningful content update?',
              options: [
                'Checking facts, replacing outdated products and adding missing steps',
                'Changing the published date only',
                'Adding the keyword ten more times',
              ],
              answer: 0,
              explain: 'Real improvements help readers; changing only the date or stuffing keywords does not.',
            },
          ],
        },
        {
          title: 'Measuring results',
          minutes: 22,
          summary:
            'Measure whether your content brings the right visitors and business results, then turn the plan into a three-month content calendar.',
          body: [
            {
              kind: 'p',
              text: 'SEO takes time, so you need to know whether you are on the right track long before big results arrive. This final lesson covers what to measure, where to find it and how to plan the next three months of content.',
            },
            { kind: 'h', text: 'Metrics at three levels' },
            {
              kind: 'table',
              head: ['Level', 'Metric', 'Where to find it'],
              rows: [
                [
                  'Visibility',
                  'Impressions, average position, number of queries a page appears for',
                  'Search Console Performance report',
                ],
                ['Traffic', 'Clicks from search, organic sessions, CTR', 'Search Console and your analytics tool'],
                [
                  'Business',
                  'Sign-ups, sales, enquiries from organic visitors',
                  'Your analytics tool with conversions set up, or your shop system',
                ],
              ],
            },
            {
              kind: 'p',
              text: 'Visibility moves first, then traffic, then business results. A new guide might gain impressions within a few weeks while clicks and sales come later. That is why visibility metrics work as leading indicators and business metrics as lagging ones.',
            },
            { kind: 'h', text: 'Reading the numbers fairly' },
            {
              kind: 'list',
              items: [
                '**Compare like with like.** Compare a month with the same month last year, or compare equal periods, because many topics are seasonal. Plant care searches may rise in spring.',
                '**Look at pages and groups, not only the site total.** A site total can hide one page growing fast and another falling.',
                '**Give it time.** Judge a new page after a few months, not a few days.',
                '**Note your changes.** Keep a simple log of what you published or updated and when, so you can connect changes to results.',
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Set up conversion tracking before you need it. If your analytics does not record purchases or sign-ups from organic visitors, you can only measure traffic, and traffic alone does not show whether content helps the business.',
            },
            { kind: 'h', text: 'A simple monthly report' },
            {
              kind: 'code',
              lang: 'text',
              caption: 'Monthly SEO report template',
              code: `Month:
1. Organic clicks and impressions (vs same month last year)
2. Organic conversions (sales / sign-ups) and conversion rate
3. Top 5 pages by clicks, and change since last month
4. Pages published or updated this month
5. Biggest winner and biggest loser, with a guess why
6. Next month: 3 actions`,
            },
            { kind: 'h', text: 'Building a three-month content calendar' },
            {
              kind: 'p',
              text: 'A calendar turns your keyword map and audit into a realistic schedule. Start with your capacity: how many pages can you research, write and publish well each month? Then mix new pages, updates and seasonal topics. Here is an example for Leaf & Pot, assuming about four pieces a month:',
            },
            {
              kind: 'table',
              head: ['Month', 'New', 'Update', 'Promotion / links'],
              rows: [
                [
                  'Month 1',
                  'Overwatering rescue guide; Low light plants category rewrite',
                  'Snake plant care guide; Best pots guide',
                  'Link new guide from 3 related pages; share in newsletter',
                ],
                [
                  'Month 2',
                  'Pet-safe houseplants guide (merged); Repotting guide',
                  'Watering basics; Plant gift ideas',
                  'Set up redirects from merged posts; add product links',
                ],
                [
                  'Month 3',
                  'Spring plant care checklist; Terracotta vs plastic pots',
                  'Fertilizer guide; Low light plants list',
                  'Review results; refresh titles with low CTR',
                ],
              ],
            },
            {
              kind: 'p',
              text: "For each item, record the owner, target keyword, brief status and publish date. Leave a little room for surprises. A calendar you can keep beats an ambitious one you abandon in week three. For a deeper dive, revisit the [Beginner's Guide to SEO](https://moz.com/beginners-guide-to-seo) chapters on measuring and tracking.",
            },
          ],
          takeaways: [
            'Measure visibility, traffic and business results; they move in that order.',
            'Compare equal periods, look at page-level trends and log your changes.',
            'Set up conversion tracking so you can see business impact.',
            'A content calendar mixes new pages, updates and promotion within your real capacity.',
          ],
          exercise: {
            title: 'Module project: a three-month content calendar',
            steps: [
              'Estimate honestly how many pieces you can publish or update well each month.',
              'From your keyword map and content audit, choose the items for the next three months, mixing new pages and updates.',
              'Place seasonal topics in the month before demand usually rises.',
              'Create a calendar with columns: month, title, URL, type (new/update), target keyword, owner, brief status, publish date.',
              'Add one promotion or internal linking task for each new page.',
              'Write the three metrics you will check monthly and the date of your first review.',
            ],
          },
          quiz: [
            {
              question: 'After publishing a new guide, which metric usually moves first?',
              options: ['Sales from organic visitors', 'Impressions in Search Console', 'Annual revenue'],
              answer: 1,
              explain: 'Visibility tends to come before clicks, and clicks before business results.',
            },
            {
              question: 'Why compare a month with the same month last year?',
              options: [
                'Because Search Console only stores one year',
                'Because it is required by Google',
                'Because it makes all numbers look better',
                'Because many topics are seasonal, so it gives a fairer comparison',
              ],
              answer: 3,
              explain:
                'Seasonal demand can make month-to-month changes misleading; year-over-year compares like with like.',
            },
          ],
        },
      ],
    },
  ],
};

export default content;
