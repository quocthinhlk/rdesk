import type { CourseContent } from '../lesson-types.ts';

// Running example used across the course: Fern & Pot, a small online shop that sells house plants
// and pots. It is a made-up shop for teaching; none of its numbers are real data.

const content: CourseContent = {
  slug: 'ads-and-analytics',
  modules: [
    // Module 1: Tracking first
    {
      lessons: [
        {
          title: 'Analytics properties and events',
          minutes: 20,
          summary:
            'Before you spend a cent on ads, you need a place to collect data. This lesson explains properties, data streams and events, the building blocks of modern web analytics.',
          body: [
            {
              kind: 'p',
              text: 'Ads cost money the moment someone clicks. If you cannot see what those people do next, you are guessing. That is why this course starts with tracking, not ads. Throughout the course we follow **Fern & Pot**, a small made-up online shop that sells house plants and pots. Its owner wants to test paid ads with a small budget, and needs to know which clicks turn into orders.',
            },
            { kind: 'h', text: 'Accounts, properties and data streams' },
            {
              kind: 'p',
              text: 'Most analytics tools, including Google Analytics, organize data in layers. The names differ a little between tools, but the idea is the same:',
            },
            {
              kind: 'list',
              items: [
                '**Account**: the top level, usually one per business.',
                '**Property**: one collection of data and reports, usually one per website or app family. Fern & Pot has one property.',
                '**Data stream**: a single source sending data into the property, such as the website or a mobile app. Each stream gets its own ID that you add to your site.',
              ],
            },
            {
              kind: 'p',
              text: 'You install a small tag on every page (directly, through your shop platform, or through a tag manager). From then on, each page view and interaction is sent to the property as an event.',
            },
            { kind: 'h', text: 'Everything is an event' },
            {
              kind: 'p',
              text: 'In Google Analytics 4, every interaction is an **event** with a name and optional **parameters** that add detail. A page view is an event called `page_view`. Adding a plant to the cart can be an event called `add_to_cart` with parameters such as the item name and price. Events come from a few places:',
            },
            {
              kind: 'table',
              head: ['Type', 'Who defines it', 'Fern & Pot example'],
              rows: [
                [
                  'Automatically collected',
                  'The tool, as soon as the tag is installed',
                  '`page_view`, `session_start`, `first_visit`',
                ],
                [
                  'Enhanced measurement',
                  'The tool, switched on in settings',
                  'Scrolls, outbound clicks, file downloads',
                ],
                [
                  'Recommended',
                  'The tool suggests the name; you send it',
                  '`add_to_cart`, `begin_checkout`, `purchase`',
                ],
                ['Custom', 'You, for anything unique to your site', '`care_guide_download` for a plant-care PDF'],
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Use the recommended event names whenever one fits. Reports and ad platforms understand them out of the box, and you avoid a mess of near-duplicates like `AddToCart`, `add-to-cart` and `cart_add`.',
            },
            { kind: 'h', text: 'Parameters carry the detail' },
            {
              kind: 'p',
              text: 'An event name tells you what happened. Parameters tell you the specifics. For an online shop, the `purchase` event is the most important one, and it should carry the order value and currency so you can later calculate return on ad spend.',
            },
            {
              kind: 'code',
              lang: 'text',
              caption: 'What a purchase event for Fern & Pot should contain',
              code: `event name:     purchase
transaction_id: FP-10482
value:          46.00
currency:       USD
items:          Monstera (medium), Terracotta pot 20 cm`,
            },
            {
              kind: 'p',
              text: 'Notice the `transaction_id`. If a customer reloads the thank-you page, the event may fire twice. A unique order ID lets the tool drop the duplicate, so your revenue is not counted twice.',
            },
            { kind: 'h', text: 'Check that it works' },
            {
              kind: 'p',
              text: 'Never assume tracking works because you pasted a tag. Open your site, click around, and watch the real-time or debug view of your analytics tool. You should see your own `page_view` events arrive within seconds. Then do a full test: add something to the cart and, if your shop allows it, place a test order. If the `purchase` event does not appear with the right value, fix it now. Every later lesson depends on this data being right.',
            },
            {
              kind: 'p',
              text: 'The [Analytics Help Center](https://support.google.com/analytics) has step-by-step setup guides for each shop platform and the full list of recommended events.',
            },
          ],
          takeaways: [
            'A property holds your data; a data stream is one source, like your website.',
            'Every interaction is an event with a name and optional parameters.',
            'Prefer recommended event names such as `purchase` and `add_to_cart`.',
            'A purchase event needs a value, a currency and a unique transaction ID.',
            'Always test tracking yourself before you trust it.',
          ],
          exercise: {
            title: 'Map the events on one landing page',
            steps: [
              'Pick one landing page you will send ad traffic to (your own, or an imaginary shop like Fern & Pot).',
              'List every action a visitor can take on it: read, click a button, add to cart, fill a form, call.',
              'For each action, write the event name you would use. Use a recommended name when one fits.',
              'For the two most important actions, list the parameters you need (for example value and currency).',
              'If you have a live site, open the real-time or debug view and confirm that at least `page_view` arrives.',
            ],
          },
          quiz: [
            {
              question: 'In Google Analytics 4, what is a data stream?',
              options: [
                'A report that shows traffic over time',
                'A single source, such as a website or app, that sends data into a property',
                'A list of all events with their parameters',
                'The connection between an analytics property and an ad account',
              ],
              answer: 1,
              explain:
                'A property can receive data from one or more streams. Each website or app is its own stream with its own ID.',
            },
            {
              question: 'Why should a purchase event include a unique transaction ID?',
              options: [
                'It is required to show the event in real-time reports',
                'It makes the event load faster',
                'It lets the tool remove duplicates, for example when the thank-you page is reloaded',
              ],
              answer: 2,
              explain: 'Without a unique ID, a reload can count the same order twice and inflate your revenue.',
            },
          ],
        },
        {
          title: 'Conversions',
          minutes: 18,
          summary:
            'A conversion is the action you actually care about. Learn how to choose conversions, give them a value and share them with your ad platforms.',
          body: [
            {
              kind: 'p',
              text: 'Your analytics tool can record dozens of events. Only a few of them matter to the business. Those few are your **conversions**: the actions that mean a visitor did what you hoped. Ad platforms use conversions to report results and, in automated bidding, to decide who to show your ads to. Choosing them well is one of the most important decisions in this course.',
            },
            { kind: 'h', text: 'Macro and micro conversions' },
            {
              kind: 'p',
              text: 'A **macro conversion** is the main goal, such as a purchase or a signed-up lead. A **micro conversion** is a smaller step that often comes before it, such as adding to cart or joining a newsletter. For Fern & Pot:',
            },
            {
              kind: 'table',
              head: ['Event', 'Type', 'Why it matters'],
              rows: [
                ['`purchase`', 'Macro', 'Money in the bank'],
                ['`begin_checkout`', 'Micro', 'Strong sign of intent'],
                ['`sign_up` (newsletter)', 'Micro', 'A cheap way to sell later'],
                ['`page_view`', 'Not a conversion', 'Happens on every visit; says nothing about intent'],
              ],
            },
            {
              kind: 'p',
              text: 'Micro conversions are useful when you have few sales. A new campaign may bring two purchases in a week, which is too few to learn from. It may bring thirty checkouts started, which tells you much more about which ads attract buyers.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'In Google Analytics 4 the events you mark as important are called **key events**. Older guides and some ad platforms still call them conversions. The idea is the same.',
            },
            { kind: 'h', text: 'Give conversions a value' },
            {
              kind: 'p',
              text: 'A purchase has a real value: the order total. Other conversions do not, but you can estimate one. Suppose Fern & Pot knows from past data that about 1 in 20 newsletter subscribers later buys, and an average order is $40. A rough value for one sign-up is then 40 ÷ 20 = $2. That number is an estimate, and you should label it as one, but it lets you compare campaigns that drive different actions.',
            },
            {
              kind: 'p',
              text: 'Be careful not to add values of steps that lead to the same sale. If a checkout is worth $10 and the purchase that follows is worth $40, counting both would say $50 came in when only $40 did. A common approach is to use only the final purchase for value-based reports and track micro conversions as counts.',
            },
            { kind: 'h', text: 'Primary versus secondary' },
            {
              kind: 'p',
              text: 'Ad platforms usually let you decide which conversions the system should optimize for and which are only reported. If you tell a platform to optimize for newsletter sign-ups, it will find people who sign up, and they may never buy. Start with one primary goal per campaign, ideally the purchase or lead, and keep the rest as secondary for context.',
            },
            { kind: 'h', text: 'Connect analytics and ads' },
            {
              kind: 'p',
              text: 'There are two common ways to get conversions into an ad platform: import them from your analytics tool, or install the platform’s own tag (for example a pixel) on your site. Many advertisers use both, but then must make sure the same sale is not counted twice inside the same platform. Whatever you choose, write it down in your tracking plan so the next person knows where numbers come from.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Privacy rules in many countries require consent before some tracking. Ask your shop platform or a legal adviser what applies to you, and expect some conversions to be missing from reports because people declined.',
            },
          ],
          takeaways: [
            'A conversion is an action that matters to the business, not just any event.',
            'Micro conversions help you learn when macro conversions are rare.',
            'Give each conversion a value, and label estimates as estimates.',
            'Optimize each campaign for one primary conversion.',
            'Document where each conversion is counted to avoid double counting.',
          ],
          exercise: {
            title: 'Choose and value your conversions',
            steps: [
              'From the events you listed in the last lesson, pick one macro conversion.',
              'Pick one or two micro conversions that usually come before it.',
              'Write down a value for each. Use real order values where you have them; estimate the rest and show your math.',
              'Decide which conversion is primary for a future ad campaign and why.',
              'Note whether each conversion will reach the ad platform through analytics import, the platform tag, or both.',
            ],
          },
          quiz: [
            {
              question: 'Why can it help to track micro conversions such as `begin_checkout`?',
              options: [
                'They give more signal to learn from when purchases are still rare',
                'They replace the need to track purchases',
                'Ad platforms only accept micro conversions',
                'They always have a higher value than purchases',
              ],
              answer: 0,
              explain:
                'Micro conversions happen more often, so you can compare ads sooner, while the purchase remains the real goal.',
            },
            {
              question:
                'A checkout is valued at $10 and the purchase after it at $40. You add both values in a report. What goes wrong?',
              options: [
                'Nothing, the report is correct',
                'The report shows $50 for what was really a $40 sale',
                'The report shows $30 because values are subtracted',
              ],
              answer: 1,
              explain: 'Both steps belong to the same sale, so adding them double counts the money.',
            },
          ],
        },
        {
          title: 'UTM parameters',
          minutes: 15,
          summary:
            'UTM tags tell your analytics tool where a visit came from. A consistent naming scheme turns messy traffic data into reports you can trust.',
          body: [
            {
              kind: 'p',
              text: 'When someone clicks a link in an email, a social post or an ad, your analytics tool tries to work out where they came from. Often it can, but not always, and not with the detail you want. **UTM parameters** are small labels you add to the end of a link to say exactly which source, medium and campaign the click belongs to.',
            },
            { kind: 'h', text: 'The five parameters' },
            {
              kind: 'table',
              head: ['Parameter', 'Answers', 'Fern & Pot example'],
              rows: [
                ['`utm_source`', 'Who sent the visit?', '`facebook`, `newsletter`, `google`'],
                ['`utm_medium`', 'What kind of channel?', '`paid_social`, `email`, `cpc`'],
                ['`utm_campaign`', 'Which campaign?', '`spring_sale_2026`'],
                ['`utm_content`', 'Which ad or link inside it?', '`video_repot`, `image_monstera`'],
                ['`utm_term`', 'Which keyword? (mostly search)', '`buy_monstera`'],
              ],
            },
            {
              kind: 'p',
              text: 'Source, medium and campaign are the ones you should always fill in. Content is very useful when you test several ads in one campaign. Term is mainly for search ads, and many search platforms can add it for you.',
            },
            { kind: 'h', text: 'A tagged link' },
            {
              kind: 'p',
              text: 'Parameters go after a `?` and are joined with `&`. Here is a link for a Fern & Pot ad on a social platform:',
            },
            {
              kind: 'code',
              lang: 'text',
              code: `https://fernandpot.example/spring-sale?utm_source=facebook&utm_medium=paid_social&utm_campaign=spring_sale_2026&utm_content=video_repot`,
            },
            {
              kind: 'p',
              text: 'When someone clicks this link, the analytics tool reads the labels and files the visit, and any purchase that follows, under that source, medium, campaign and content.',
            },
            { kind: 'h', text: 'Naming rules that save you later' },
            {
              kind: 'list',
              items: [
                '**Use lowercase only.** UTM values are case sensitive, so `Facebook` and `facebook` show up as two different sources.',
                '**Use underscores or hyphens, never spaces.** Spaces get encoded as `%20` and are easy to mistype.',
                '**Agree on a fixed list** of sources and mediums and keep it in a shared sheet.',
                '**Never tag internal links** (from one page of your site to another). It can start a new session and overwrite the real source.',
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Analytics tools group traffic into channels partly by the medium. Using common mediums like `cpc`, `email` or `paid_social` helps your visits land in the right channel group. Check the default channel rules in the [Analytics Help Center](https://support.google.com/analytics).',
            },
            { kind: 'h', text: 'Your tracking plan' },
            {
              kind: 'p',
              text: 'You now have the three pieces of a simple **tracking plan**: the events you collect, the conversions you care about, and the naming scheme for links. Put them in one document or spreadsheet. A good plan answers: what do we track, what is it called, where does it fire, how much is it worth, and how do we tag links to it. When numbers look odd later, this is the first place you check.',
            },
          ],
          takeaways: [
            'UTM tags label a link with source, medium, campaign and optionally content and term.',
            'Always set source, medium and campaign.',
            'Values are case sensitive: use lowercase and no spaces.',
            'Never put UTM tags on links inside your own site.',
            'Keep events, conversions and UTM naming together in one tracking plan.',
          ],
          exercise: {
            title: 'Finish the tracking plan for one landing page',
            steps: [
              'Create a sheet with three tabs: Events, Conversions, Link naming.',
              'Copy in the events and conversions you chose in the previous two lessons, with their values.',
              'On the Link naming tab, list the allowed `utm_source` and `utm_medium` values you will use.',
              'Write three fully tagged links to your landing page: one for a search ad, one for a social ad, one for an email.',
              'Ask someone else to read the plan and tell you anything that is unclear, then fix it.',
            ],
          },
          quiz: [
            {
              question:
                'Your report shows both `Newsletter` and `newsletter` as sources. What is the most likely cause?',
              options: [
                'The analytics tool has a bug',
                'Two different people subscribed',
                'Links were tagged with inconsistent capitalization, and UTM values are case sensitive',
                'The newsletter was sent twice',
              ],
              answer: 2,
              explain:
                'The tool treats different capitalization as different values, so a lowercase-only rule prevents this split.',
            },
            {
              question: 'Which link should NOT have UTM parameters?',
              options: [
                'A link in a paid social ad',
                'A link from your home page to your product page',
                'A link in your monthly email',
              ],
              answer: 1,
              explain: 'Tagging internal links can restart the session and replace the real source of the visit.',
            },
          ],
        },
      ],
    },
    // Module 2: Search ads
    {
      lessons: [
        {
          title: 'Campaigns, ad groups, keywords',
          minutes: 20,
          summary:
            'Search ads are organized in layers. A clean structure, built around what people are searching for, makes campaigns easier to control and to read.',
          body: [
            {
              kind: 'p',
              text: 'Search ads show up when someone types a query into a search engine. That makes them different from almost every other ad: the person has already told you what they want. Your job is to match that intent with the right ad and the right page. A clear account structure is how you do that.',
            },
            { kind: 'h', text: 'The three layers' },
            {
              kind: 'list',
              items: [
                '**Campaign**: holds the budget, location, language, schedule and bidding strategy. Settings here apply to everything inside.',
                '**Ad group**: a set of closely related keywords plus the ads that should show for them.',
                '**Keywords**: the words and phrases you want to match to people’s searches.',
              ],
            },
            {
              kind: 'p',
              text: 'The rule of thumb: everything in one ad group should be close enough in meaning that one ad and one landing page fit all of it. If you find yourself wanting a different ad for some keywords, they belong in another ad group.',
            },
            { kind: 'h', text: 'Building around intent' },
            {
              kind: 'p',
              text: 'Think about what people search for when they are ready to buy what you sell. For Fern & Pot, some searches signal clear buying intent, while others are about learning:',
            },
            {
              kind: 'table',
              head: ['Search', 'Intent', 'Good fit for ads?'],
              rows: [
                ['buy monstera plant online', 'Buy now', 'Yes'],
                ['large terracotta pot', 'Shopping, comparing', 'Yes'],
                ['why are my monstera leaves yellow', 'Learning', 'Usually better for content and SEO'],
                ['monstera wallpaper', 'Something else', 'No'],
              ],
            },
            {
              kind: 'p',
              text: 'With a small test budget, start with the searches closest to a purchase. They cost more per click in many markets, but each click is more likely to buy.',
            },
            { kind: 'h', text: 'A draft structure for Fern & Pot' },
            {
              kind: 'code',
              lang: 'text',
              code: `Campaign: Search - Plants - US (daily budget set here)
  Ad group: Monstera
    keywords: buy monstera, monstera plant for sale, monstera delivery
    landing page: /plants/monstera
  Ad group: Snake plant
    keywords: buy snake plant, snake plant for sale
    landing page: /plants/snake-plant

Campaign: Search - Pots - US
  Ad group: Terracotta pots
    keywords: terracotta pots, large terracotta pot
    landing page: /pots/terracotta`,
            },
            {
              kind: 'p',
              text: 'Plants and pots are in separate campaigns because the owner wants to control their budgets separately. Within each campaign, every ad group points to the single page that best answers the search.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Keep a simple naming pattern such as `Network - Product - Country`. When you read reports in a few weeks, names like `Campaign 3` will tell you nothing.',
            },
            { kind: 'h', text: 'Finding keyword ideas' },
            {
              kind: 'p',
              text: 'Start with your own words: product names, what customers call things, and the questions you hear from them. Then use the keyword planning tool inside your ad platform to see related searches and rough volumes. Free training in [Google Skillshop](https://skillshop.withgoogle.com/) walks through the planner step by step. Do not chase every idea it gives you; pick the ones that match what you actually sell.',
            },
          ],
          takeaways: [
            'Search ads match a stated need, so start from intent.',
            'Campaigns hold budget and settings; ad groups hold related keywords and ads.',
            'Everything in one ad group should fit one ad and one landing page.',
            'With a small budget, start with searches closest to a purchase.',
            'Use clear, consistent names for campaigns and ad groups.',
          ],
          exercise: {
            title: 'Sketch your campaign structure',
            steps: [
              'Write down 20 searches someone might type before buying your product.',
              'Mark each one as buy, compare, learn or unrelated.',
              'Group the buy and compare searches into 2–4 ad groups by meaning.',
              'Give each ad group one landing page URL that best answers those searches.',
              'Decide whether you need one campaign or several, based on how you want to split the budget.',
            ],
          },
          quiz: [
            {
              question: 'Where are the daily budget and location targeting usually set in a search account?',
              options: ['On each keyword', 'On each ad', 'On the campaign', 'On the landing page'],
              answer: 2,
              explain:
                'Campaign-level settings, such as budget, location and bidding, apply to every ad group inside it.',
            },
            {
              question: 'When should two keywords go into different ad groups?',
              options: [
                'When they need a different ad or landing page to match the search well',
                'When they have different numbers of words',
                'Never, all keywords should be in one ad group',
              ],
              answer: 0,
              explain:
                'An ad group shares its ads, so keywords that need a different message belong in their own group.',
            },
          ],
        },
        {
          title: 'Match types and negatives',
          minutes: 18,
          summary:
            'Match types decide how closely a search must match your keyword. Negative keywords stop your ads from showing on searches you do not want.',
          body: [
            {
              kind: 'p',
              text: 'A keyword is not an exact instruction. Search platforms show your ad for searches that are similar to your keyword, and **match types** control how similar. Getting this wrong is one of the fastest ways to waste a small budget.',
            },
            { kind: 'h', text: 'The three match types' },
            {
              kind: 'p',
              text: 'Google Ads, for example, uses three match types. Each one is written differently:',
            },
            {
              kind: 'table',
              head: ['Match type', 'How you write it', 'Can match', 'Reach'],
              rows: [
                ['Broad', 'terracotta pot', 'Searches related to the meaning, even without your words', 'Widest'],
                ['Phrase', '"terracotta pot"', 'Searches that include the meaning of the phrase', 'Medium'],
                ['Exact', '[terracotta pot]', 'Searches with the same meaning or intent', 'Narrowest'],
              ],
            },
            {
              kind: 'p',
              text: 'Platforms have loosened these rules over the years, so even exact match can show for close variants such as plurals, misspellings or reworded searches with the same meaning. Always check the current definitions in your platform’s help pages.',
            },
            { kind: 'h', text: 'Which to use when' },
            {
              kind: 'list',
              items: [
                '**Exact and phrase** give you control. They suit small budgets and campaigns you are still learning about.',
                '**Broad** finds searches you never thought of. It works best when the platform has plenty of conversion data and you use automated bidding toward a clear goal.',
                'A common starting point: phrase and exact for your core keywords, then test broad later in a separate ad group or campaign so you can compare.',
              ],
            },
            { kind: 'h', text: 'The search terms report' },
            {
              kind: 'p',
              text: 'Your keywords are what you bid on. **Search terms** are what people actually typed. Most platforms show a search terms report listing the real queries that triggered your ads. Read it at least weekly in the first month. For Fern & Pot, the keyword "terracotta pot" might bring in searches like these:',
            },
            {
              kind: 'code',
              lang: 'text',
              code: `large terracotta pot with drainage     -> great, keep
terracotta pot painting ideas          -> not a buyer, add negative: painting
diy terracotta pot                     -> not a buyer, add negative: diy
terracotta pot wholesale 500           -> wrong customer, add negative: wholesale`,
            },
            { kind: 'h', text: 'Negative keywords' },
            {
              kind: 'p',
              text: 'A **negative keyword** tells the platform not to show your ad when the search contains that word. Negatives have match types too, and they behave more literally than normal keywords: a negative usually does not block close variants, so you may need to add plurals or misspellings yourself.',
            },
            {
              kind: 'p',
              text: 'Some negatives are worth adding before you even start. For a shop that only sells new plants, good starting negatives might be `free`, `diy`, `wallpaper`, `drawing` and `jobs`. You can add negatives to one ad group, one campaign, or a shared list used by many campaigns.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Be careful with broad negatives. Adding `cheap` as a negative may block searches like "cheap terracotta pots" from people who would happily buy your mid-priced pots. Look at the actual search terms before you exclude a word.',
            },
          ],
          takeaways: [
            'Match types control how closely a search must match your keyword.',
            'Exact and phrase give control; broad gives reach and needs good data.',
            'The search terms report shows what people really typed.',
            'Negative keywords block searches you do not want to pay for.',
            'Check search terms weekly in the first month of a campaign.',
          ],
          exercise: {
            title: 'Set match types and a negative list',
            steps: [
              'Take the ad groups you sketched in the last lesson.',
              'For each keyword, choose phrase or exact match and write it in the right notation.',
              'Brainstorm ten searches that contain your words but are not from buyers.',
              'Turn them into a starting negative keyword list.',
              'Decide whether each negative belongs on one ad group, one campaign, or a shared list.',
            ],
          },
          quiz: [
            {
              question: 'How is a phrase match keyword written in Google Ads?',
              options: ['[terracotta pot]', '"terracotta pot"', '+terracotta +pot', 'terracotta pot'],
              answer: 1,
              explain: 'Quotes mark phrase match, square brackets mark exact match, and no symbols means broad match.',
            },
            {
              question: 'Your ads show for "diy terracotta pot" and you only sell finished pots. What is the best fix?',
              options: [
                'Raise your bid so the ad shows higher',
                'Switch every keyword to broad match',
                'Add "diy" as a negative keyword',
              ],
              answer: 2,
              explain: 'A negative keyword stops the ad from showing on searches that include that word.',
            },
          ],
        },
        {
          title: 'Writing ads that fit the search',
          minutes: 20,
          summary:
            'A search ad works when it answers the exact search in a few words. Learn how responsive search ads are built and how to write headlines that earn the click.',
          body: [
            {
              kind: 'p',
              text: 'A search ad has very little space and a very clear job: show the person that the page behind the click is exactly what they were looking for. The best search ads feel like a direct reply to the query.',
            },
            { kind: 'h', text: 'How responsive search ads work' },
            {
              kind: 'p',
              text: 'On Google Ads, the standard text ad is the **responsive search ad**. You write several short headlines and a few longer descriptions, and the system tests combinations and shows the ones it expects to perform best. At the time of writing, you can add up to 15 headlines of up to 30 characters and up to 4 descriptions of up to 90 characters. Limits can change, so check the current numbers in the help center.',
            },
            {
              kind: 'p',
              text: 'Because headlines are mixed and matched, **each one must make sense on its own and next to any other**. Do not write a headline that only works after another specific headline.',
            },
            { kind: 'h', text: 'What to put in the headlines' },
            {
              kind: 'list',
              items: [
                '**The thing they searched for.** If the ad group is about monstera plants, at least a few headlines should say "Monstera".',
                '**A reason to choose you.** Something true and specific: delivery area, guarantee, size range, care support.',
                '**A clear next step.** "Shop Monstera Plants", "Order Today".',
                '**Proof, if you have it.** Only real facts: years in business, return policy. Never invent ratings or reviews.',
              ],
            },
            { kind: 'h', text: 'An example for Fern & Pot' },
            {
              kind: 'code',
              lang: 'text',
              caption: 'Ad group: Monstera (some of the headlines and descriptions)',
              code: `Headlines (each 30 characters or fewer)
  Monstera Plants for Sale
  Healthy Monstera, Delivered
  Pots Sized to Fit Your Plant
  30-Day Plant Health Promise
  Shop Monstera Online Today

Descriptions (each 90 characters or fewer)
  Hand-picked Monstera plants, packed with care and shipped to your door across the US.
  Not sure about care? Every plant comes with a simple watering and light guide.

Final URL: https://fernandpot.example/plants/monstera`,
            },
            {
              kind: 'p',
              text: 'The promise and the delivery area here are examples for a made-up shop. In your own ads, only claim what is true and what your landing page backs up.',
            },
            { kind: 'h', text: 'Match the landing page' },
            {
              kind: 'p',
              text: 'A click is only half the job. If the ad says "Monstera Plants for Sale" and the page opens on a general home page, many people leave. Send each ad group to the page that shows exactly what the ad promised, with the price and the buy button easy to find. Search platforms also look at how relevant your ad and page are to the search when they decide where and how often to show your ad.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Ad platforms offer extra lines under the ad, often called assets or extensions: links to other pages, short callouts, phone numbers. They are free to add and make the ad larger. Add a few that are useful, like links to "Pots" and "Plant care guide".',
            },
            {
              kind: 'p',
              text: 'To practice, the free Google Ads search course in [Google Skillshop](https://skillshop.withgoogle.com/) has examples of good and weak ads, and ends with an optional certification.',
            },
          ],
          takeaways: [
            'A good search ad reads like a direct answer to the search.',
            'Responsive search ads mix headlines, so each must stand on its own.',
            'Include the searched term, a true reason to choose you and a next step.',
            'Never invent reviews, ratings or claims.',
            'Send each ad group to the page that matches the ad.',
          ],
          exercise: {
            title: 'Write your search campaign draft',
            steps: [
              'For each ad group from the previous lessons, write at least 8 headlines and 3 descriptions within the character limits.',
              'Check that each headline makes sense on its own.',
              'Highlight every claim and confirm it is true and visible on the landing page.',
              'Add the final URL with UTM tags following your tracking plan.',
              'Put structure, keywords with match types, negatives and ads into one document: this is your search campaign draft.',
            ],
          },
          quiz: [
            {
              question: 'Why must each headline in a responsive search ad make sense on its own?',
              options: [
                'Because the platform combines headlines in different orders',
                'Because only one headline is ever shown',
                'Because headlines are translated automatically',
                'Because longer headlines are cut off',
              ],
              answer: 0,
              explain: 'The system tests many combinations, so any headline can appear next to any other.',
            },
            {
              question: 'Someone clicks an ad for "Monstera Plants for Sale". Where should they land?',
              options: [
                'The home page, so they can see the whole shop',
                'The about page, to build trust',
                'The Monstera product page with price and buy button',
              ],
              answer: 2,
              explain: 'The page should deliver exactly what the ad promised, which makes buying easier.',
            },
          ],
        },
      ],
    },
    // Module 3: Social ads
    {
      lessons: [
        {
          title: 'Audiences and lookalikes',
          minutes: 20,
          summary:
            'Social ads find people by who they are and what they do, not by what they search. Learn the main audience types and when to use each.',
          body: [
            {
              kind: 'p',
              text: 'On search, people come to you with a need. On social platforms, they are scrolling for fun or news, and your ad interrupts them. That changes everything: you choose **who** sees the ad, and the ad has to create interest that did not exist a second ago. This lesson covers the "who".',
            },
            { kind: 'h', text: 'Three kinds of audience' },
            {
              kind: 'table',
              head: ['Audience', 'Built from', 'Fern & Pot example'],
              rows: [
                [
                  'Core or saved audience',
                  'Location, age, language and interests the platform infers',
                  'Adults in the US interested in houseplants or interior design',
                ],
                [
                  'Custom audience',
                  'Your own data: site visitors, customer lists, people who engaged with your page',
                  'People who viewed a plant page in the last 30 days but did not buy',
                ],
                [
                  'Lookalike audience',
                  'People the platform finds who resemble a source audience',
                  'People similar to past buyers',
                ],
              ],
            },
            { kind: 'h', text: 'Custom audiences: warm people' },
            {
              kind: 'p',
              text: 'People who already know you are usually the cheapest to convert. Showing ads to them again is often called **retargeting**. A common setup is to target people who added to cart but did not purchase, with a reminder ad. Retargeting audiences are small, so they cannot carry all of your growth, but they often give the best return.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Uploading a customer list is only allowed if you collected that data with the right consent and follow the platform’s rules. Ask before you upload, and never use data you are not allowed to use for ads.',
            },
            { kind: 'h', text: 'Lookalikes: people like your best customers' },
            {
              kind: 'p',
              text: 'A **lookalike audience** starts from a source you choose, such as past buyers, and asks the platform to find other people who share traits with them. The quality of the source matters most. A source of real buyers usually works better than a source of everyone who ever liked a post. On Meta platforms, you can also choose how close the match should be: a smaller, closer audience or a larger, looser one.',
            },
            { kind: 'h', text: 'Broad targeting and the algorithm' },
            {
              kind: 'p',
              text: 'Ad platforms have become good at finding buyers on their own when you give them a clear conversion goal and enough data. Many advertisers now use quite broad audiences and let the ad creative and the conversion signal do the work. With a small budget and little data, though, it is still sensible to test a focused audience against a broad one and compare cost per result.',
            },
            { kind: 'h', text: 'A simple test plan' },
            {
              kind: 'code',
              lang: 'text',
              code: `Ad set A: Broad - US adults 25-55, no interests
Ad set B: Interests - houseplants, gardening, interior design
Ad set C: Lookalike - based on past buyers
Ad set D: Retargeting - visitors who added to cart in last 14 days

Same ads in A, B and C so only the audience differs.`,
            },
            {
              kind: 'p',
              text: 'Keeping the ads the same across A, B and C means any difference in results comes from the audience, not the creative. [Meta Blueprint](https://www.facebook.com/business/learn) has free lessons on each audience type with current setup steps.',
            },
          ],
          takeaways: [
            'Social ads interrupt people, so you choose who sees them.',
            'Core audiences use demographics and interests; custom audiences use your own data.',
            'Retargeting warm audiences often gives the best return but has limited size.',
            'Lookalikes are only as good as the source audience.',
            'Change only the audience when testing audiences.',
          ],
          exercise: {
            title: 'Define the audience for your ad variations',
            steps: [
              'Describe your best customer in three sentences: who they are and why they buy.',
              'Write one core audience (location, age, interests) based on that description.',
              'List the custom audiences you could build from your own data, and check you have consent for each.',
              'Pick one source audience for a lookalike and explain why it represents good customers.',
              'Choose the single audience you will use for your module project.',
            ],
          },
          quiz: [
            {
              question: 'What is a lookalike audience?',
              options: [
                'People who visited your site in the last 30 days',
                'People the platform finds who resemble a source audience you provide',
                'Everyone in a country who matches an age range',
              ],
              answer: 1,
              explain: 'A lookalike starts from your source audience, like past buyers, and finds similar people.',
            },
            {
              question: 'You want to know which audience works best. What should you keep the same across ad sets?',
              options: ['The ad creative', 'The audience', 'Nothing, change everything at once', 'The ad set names'],
              answer: 0,
              explain: 'If only the audience differs, any change in results can be credited to the audience.',
            },
          ],
        },
        {
          title: 'Creative that stops the scroll',
          minutes: 22,
          summary:
            'On social feeds the creative does most of the work. Learn a simple structure for ads that grab attention, explain the offer and ask for action.',
          body: [
            {
              kind: 'p',
              text: 'In a feed, your ad sits between photos from friends and videos from creators. People decide in a moment whether to keep scrolling. The image or video, called the **creative**, is often the biggest single factor in whether a social ad works. Targeting decides who could see it; creative decides whether they notice.',
            },
            { kind: 'h', text: 'Hook, value, action' },
            {
              kind: 'p',
              text: 'A simple way to plan any social ad is three parts:',
            },
            {
              kind: 'list',
              ordered: true,
              items: [
                '**Hook**: the first second or the main image. Something that makes the right person stop. A surprising visual, a familiar problem, a bold question.',
                '**Value**: why this matters to them. What they get, what problem goes away.',
                '**Action**: what to do next. Shop, learn more, sign up.',
              ],
            },
            { kind: 'h', text: 'Native beats polished' },
            {
              kind: 'p',
              text: 'Ads that look like normal posts in the feed often get more attention than glossy studio shots, because they do not look like ads at first glance. For Fern & Pot, a phone video of someone unboxing a plant may outperform a perfect product photo. You will not know until you test, which is why you make several versions.',
            },
            {
              kind: 'list',
              items: [
                'Design for mobile first and for vertical or square formats.',
                'Assume the sound is off. Add captions or text on screen.',
                'Show the product early, ideally in the first few seconds.',
                'Keep text on images short so the picture still does the work.',
              ],
            },
            { kind: 'h', text: 'Three variations for one audience' },
            {
              kind: 'p',
              text: 'Good variations test different ideas, not just different colors. Here are three angles for the same Fern & Pot audience of new plant owners:',
            },
            {
              kind: 'code',
              lang: 'text',
              code: `Variation 1 - Problem
  Visual: a drooping plant next to a healthy one
  Primary text: Plants keep dying on you? Start with one that forgives mistakes.
  Headline: Easy-care plants for beginners
  Button: Shop now

Variation 2 - Unboxing
  Visual: short vertical video, box opened, plant lifted out
  Primary text: Packed with care, delivered ready to grow.
  Headline: See how your plant arrives
  Button: Shop now

Variation 3 - Room makeover
  Visual: same corner of a room, before and after adding plants and pots
  Primary text: One corner. Three plants. A whole new room.
  Headline: Plants and pots that match
  Button: Learn more

UTM content: problem_beginner / video_unboxing / image_makeover`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Use a different `utm_content` value for each variation. Then your analytics tool can tell you which creative brought buyers, not only which one got clicks.',
            },
            { kind: 'h', text: 'Stay honest and within the rules' },
            {
              kind: 'p',
              text: 'Every platform has advertising policies. Claims about health, money or before-and-after results are often restricted. Do not use fake buttons, fake reviews or images that pretend to be something else. Beyond the rules, misleading ads bring the wrong people and lead to refunds and complaints. [Meta Blueprint](https://www.facebook.com/business/learn) includes lessons on creative best practices and ad policies.',
            },
          ],
          takeaways: [
            'Creative is often the biggest factor in social ad performance.',
            'Plan each ad as hook, value, action.',
            'Design for mobile and for sound off.',
            'Test different ideas, not small cosmetic changes.',
            'Tag each variation with its own `utm_content` value.',
          ],
          exercise: {
            title: 'Make three ad variations for one audience',
            steps: [
              'Use the audience you chose in the previous lesson.',
              'Write three different angles (for example problem, product in use, result).',
              'For each, write the hook, primary text, headline and button.',
              'Sketch or describe the visual for each in one or two sentences.',
              'Add a tagged URL for each with a different `utm_content` value.',
            ],
          },
          quiz: [
            {
              question: 'Why should social video ads include captions or on-screen text?',
              options: [
                'Platforms reject videos without captions',
                'Many people watch with the sound off',
                'Captions lower the cost per click automatically',
              ],
              answer: 1,
              explain: 'A large share of feed viewing happens without sound, so the message must work visually.',
            },
            {
              question: 'Which set of variations is the most useful test?',
              options: [
                'The same image in blue, green and red',
                'The same ad with three different button colors',
                'The same text with three slightly different fonts',
                'Three different angles: a problem, an unboxing and a room makeover',
              ],
              answer: 3,
              explain: 'Testing different ideas teaches you what message works; cosmetic changes rarely do.',
            },
          ],
        },
        {
          title: 'Budgets and bidding',
          minutes: 18,
          summary:
            'Your budget sets how much you can spend; your bidding strategy decides how the platform spends it. Learn the common options and how to set a test budget.',
          body: [
            {
              kind: 'p',
              text: 'Most ad platforms run an auction every time there is a chance to show an ad. Your **bid strategy** tells the platform what you are willing to pay and what you are trying to get. Your **budget** caps how much you spend. Together they decide how much data you collect and how fast.',
            },
            { kind: 'h', text: 'Daily and lifetime budgets' },
            {
              kind: 'list',
              items: [
                '**Daily budget**: an average amount per day. Platforms may spend a bit more on some days and less on others, so do not expect it to be exact each day.',
                '**Lifetime budget**: a total for a fixed period, such as a two-week promotion. The platform paces spending across the dates.',
              ],
            },
            { kind: 'h', text: 'Common bidding strategies' },
            {
              kind: 'table',
              head: ['Strategy', 'What you tell the platform', 'Good when'],
              rows: [
                ['Manual bids', 'The maximum you will pay per click', 'You want full control and have time to adjust'],
                [
                  'Maximize clicks or results',
                  'Get as many as possible within budget',
                  'You are starting and want data',
                ],
                [
                  'Target cost per action (or cost cap)',
                  'Aim for an average cost per conversion',
                  'You know what a customer is worth',
                ],
                ['Target return on ad spend', 'Aim for a revenue-to-cost ratio', 'You track purchase values reliably'],
              ],
            },
            {
              kind: 'p',
              text: 'Names differ between platforms, but the ideas are similar. Automated strategies need conversion data to work well. A brand-new campaign with no conversions gives the system very little to learn from.',
            },
            { kind: 'h', text: 'The learning period' },
            {
              kind: 'p',
              text: 'After you launch or make a big change, automated campaigns go through a **learning** period where results swing a lot. Changing budgets, audiences or ads every day restarts or prolongs it. A practical rule: decide what you will test, launch it, and leave it alone for several days unless something is clearly broken.',
            },
            { kind: 'h', text: 'Setting a test budget' },
            {
              kind: 'p',
              text: 'A test budget should be big enough to get a meaningful number of results. One simple way to think about it uses a target cost per acquisition (CPA). Suppose Fern & Pot estimates it can pay up to $15 to win a new customer, and wants at least 20 purchases before judging a campaign:',
            },
            {
              kind: 'code',
              lang: 'text',
              code: `Target CPA:              $15
Purchases wanted:        20
Rough test budget:       15 x 20 = $300
Spread over 14 days:     300 / 14 = about $21 per day`,
            },
            {
              kind: 'p',
              text: 'If that is more than you can spend, optimize for a micro conversion like add to cart, which happens more often, or test fewer things at once. Splitting $300 across ten ad sets gives each one too little to learn anything.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Only spend what you can afford to lose while learning. A test that tells you "this does not work" is a useful result, not a failure.',
            },
          ],
          takeaways: [
            'Budget caps spending; bidding strategy decides how it is spent.',
            'Daily budgets are averages, lifetime budgets cover a fixed period.',
            'Automated bidding needs conversion data to work well.',
            'Avoid frequent changes during the learning period.',
            'Size a test budget from your target CPA and the number of results you need.',
          ],
          exercise: {
            title: 'Plan the budget for your ad variations',
            steps: [
              'Estimate how much you can pay for one customer or lead (your target CPA). Show how you got there.',
              'Decide how many conversions you need before you judge the test.',
              'Calculate a rough test budget and a daily amount for your chosen test length.',
              'Pick a bidding strategy and write one sentence on why.',
              'Add budget, bidding and the three variations to one page: this completes your module project.',
            ],
          },
          quiz: [
            {
              question:
                'Your target CPA is $20 and you want 25 conversions before judging. What is a rough test budget?',
              options: ['$45', '$250', '$500', '$1,250'],
              answer: 2,
              explain: 'Budget ≈ target CPA × conversions wanted = 20 × 25 = $500.',
            },
            {
              question: 'Why should you avoid changing a campaign every day right after launch?',
              options: [
                'Platforms charge a fee for each change',
                'Big changes can restart or extend the learning period and make results noisy',
                'Changes are not saved until the next week',
              ],
              answer: 1,
              explain: 'Automated systems need stable conditions to learn; constant edits keep them guessing.',
            },
          ],
        },
      ],
    },
    // Module 4: Reading the numbers
    {
      lessons: [
        {
          title: 'CTR, CPC, CPA, ROAS',
          minutes: 22,
          summary:
            'Four ratios explain most of what happens in an ad campaign. Learn the exact formulas, what each tells you and how they connect.',
          body: [
            {
              kind: 'p',
              text: 'Ad reports are full of numbers. A few of them, used together, tell you nearly everything you need: are people noticing the ad, how much does attention cost, how much does a result cost, and does the money come back? This lesson gives you the exact formulas and a worked example.',
            },
            { kind: 'h', text: 'The formulas' },
            {
              kind: 'table',
              head: ['Metric', 'Formula', 'Tells you'],
              rows: [
                ['CTR (click-through rate)', 'clicks ÷ impressions × 100%', 'Do people who see the ad click it?'],
                ['CPC (cost per click)', 'cost ÷ clicks', 'What does each visit cost?'],
                ['Conversion rate', 'conversions ÷ clicks × 100%', 'Do visitors do what you want?'],
                ['CPA (cost per acquisition)', 'cost ÷ conversions', 'What does each result cost?'],
                ['ROAS (return on ad spend)', 'conversion value ÷ cost', 'How much revenue per unit of spend?'],
                ['CPM (cost per mille)', 'cost ÷ impressions × 1,000', 'What does reach cost?'],
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Some tools calculate conversion rate per session or per interaction instead of per click. Check the definition before comparing numbers from two different tools.',
            },
            { kind: 'h', text: 'A worked example' },
            {
              kind: 'p',
              text: 'Here are two weeks of made-up data for two Fern & Pot campaigns:',
            },
            {
              kind: 'table',
              head: ['', 'Search: Monstera', 'Social: Video unboxing'],
              rows: [
                ['Impressions', '8,000', '60,000'],
                ['Clicks', '400', '900'],
                ['Cost', '$320', '$360'],
                ['Purchases', '16', '12'],
                ['Purchase value', '$800', '$480'],
                ['CTR', '400 ÷ 8,000 = 5.0%', '900 ÷ 60,000 = 1.5%'],
                ['CPC', '320 ÷ 400 = $0.80', '360 ÷ 900 = $0.40'],
                ['Conversion rate', '16 ÷ 400 = 4.0%', '12 ÷ 900 ≈ 1.3%'],
                ['CPA', '320 ÷ 16 = $20', '360 ÷ 12 = $30'],
                ['ROAS', '800 ÷ 320 = 2.5', '480 ÷ 360 ≈ 1.33'],
              ],
            },
            {
              kind: 'p',
              text: 'Notice the trap. The social campaign has **half the cost per click**, which looks great on its own. But its visitors convert far less often, so each purchase costs more and each dollar spent brings back less. Cheap clicks are not the goal; profitable results are.',
            },
            { kind: 'h', text: 'How the numbers connect' },
            {
              kind: 'p',
              text: 'CPA equals CPC divided by conversion rate. For the search campaign: $0.80 ÷ 0.04 = $20. That gives you two levers. You can lower CPA by paying less per click (better ads, better targeting) or by turning more visitors into buyers (better landing page, better offer).',
            },
            { kind: 'h', text: 'Is the ROAS good enough?' },
            {
              kind: 'p',
              text: 'ROAS is revenue, not profit. A ROAS of 2.5 means $2.50 of sales for each $1 of ads. Whether that is good depends on your margins. If Fern & Pot keeps 50% of each sale after product and shipping costs, then $800 of sales leaves $400, and after $320 of ads, $80 remains. Positive, but slim. The **break-even ROAS** is 1 ÷ margin: with a 50% margin, that is 1 ÷ 0.5 = 2. Below 2, the campaign loses money on the first order.',
            },
            {
              kind: 'p',
              text: 'Some businesses accept a low first-order ROAS because customers come back and buy again. That is a valid choice, but make it on purpose and with real repeat-purchase data, not hope.',
            },
          ],
          takeaways: [
            'CTR = clicks ÷ impressions; CPC = cost ÷ clicks.',
            'CPA = cost ÷ conversions; ROAS = conversion value ÷ cost.',
            'Cheap clicks do not mean cheap results.',
            'CPA = CPC ÷ conversion rate, which gives you two levers.',
            'Break-even ROAS = 1 ÷ margin; ROAS is revenue, not profit.',
          ],
          exercise: {
            title: 'Calculate the metrics for a campaign',
            steps: [
              'Use real data from any campaign you can access, or copy the example table into a spreadsheet.',
              'Add formulas for CTR, CPC, conversion rate, CPA and ROAS.',
              'Estimate your margin and calculate your break-even ROAS.',
              'Mark each campaign as above or below break-even.',
              'Write two sentences: which lever (CPC or conversion rate) would you work on first, and why?',
            ],
          },
          quiz: [
            {
              question: 'A campaign spent $500, got 1,000 clicks and 25 purchases worth $1,500. What are CPA and ROAS?',
              options: ['CPA $0.50, ROAS 3', 'CPA $20, ROAS 3', 'CPA $20, ROAS 0.33', 'CPA $60, ROAS 2'],
              answer: 1,
              explain: 'CPA = 500 ÷ 25 = $20. ROAS = 1,500 ÷ 500 = 3.',
            },
            {
              question: 'Your margin is 40%. What is your break-even ROAS on the first order?',
              options: ['0.4', '1.4', '2.5'],
              answer: 2,
              explain: 'Break-even ROAS = 1 ÷ margin = 1 ÷ 0.4 = 2.5.',
            },
          ],
        },
        {
          title: 'Attribution and its limits',
          minutes: 18,
          summary:
            'Attribution decides which ad gets credit for a sale. Different models and tools give different answers, and none of them sees everything.',
          body: [
            {
              kind: 'p',
              text: 'Imagine a customer sees a Fern & Pot video on social media on Monday, searches for "fern and pot monstera" on Wednesday, clicks a search ad, leaves, and finally buys on Friday after opening the newsletter. Which channel made the sale? **Attribution** is the set of rules that answers that question, and the honest answer is: it depends on the rules.',
            },
            { kind: 'h', text: 'Common attribution models' },
            {
              kind: 'table',
              head: ['Model', 'Who gets the credit', 'In our example'],
              rows: [
                ['Last click', 'The last click before the sale', 'Email gets 100%'],
                ['First click', 'The first click', 'Social gets 100%'],
                ['Linear', 'All touchpoints equally', 'Social, search, email a third each'],
                ['Data-driven', 'Shares estimated from patterns in your data', 'Varies by account'],
              ],
            },
            {
              kind: 'p',
              text: 'Last click is simple and has been used for a long time, but it tends to under-credit channels that create interest early, such as social video. Many tools now default to data-driven models, which use your account’s data to estimate how much each touchpoint contributed. They are an estimate, not a fact.',
            },
            { kind: 'h', text: 'Why platforms disagree' },
            {
              kind: 'p',
              text: 'If you add up the sales each ad platform reports, the total is often higher than your real sales. This happens for several reasons:',
            },
            {
              kind: 'list',
              items: [
                '**Each platform credits itself.** Social and search may both claim the same Friday sale.',
                '**View-through conversions.** Some platforms count a sale if someone only saw an ad, without clicking.',
                '**Different windows.** One tool counts sales within 7 days of a click, another within 30.',
                '**Missing data.** Ad blockers, consent choices, browser privacy features and people switching devices all hide some steps.',
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Pick one source of truth for business decisions, usually your shop’s own order data plus your analytics tool, and use each ad platform’s numbers mainly to compare campaigns within that platform.',
            },
            { kind: 'h', text: 'Testing for real impact' },
            {
              kind: 'p',
              text: 'Attribution tells you who touched a sale. It does not prove the ad caused it. Some people would have bought anyway, especially customers who search for your brand name. To estimate real impact, businesses use **incrementality tests**: for example, pause a campaign in some regions and keep it running in similar ones, then compare sales. Some platforms offer built-in lift studies. Even a simple before-and-after check of total sales when you pause a campaign can be revealing, as long as you remember that seasons and other changes also move the numbers.',
            },
            {
              kind: 'p',
              text: 'The [Analytics Help Center](https://support.google.com/analytics) explains the attribution settings and lookback windows available in Google Analytics.',
            },
          ],
          takeaways: [
            'Attribution models decide which touchpoint gets credit for a sale.',
            'Last click is simple but under-credits early touchpoints.',
            'Platforms usually over-count because each credits itself.',
            'Choose one source of truth for business decisions.',
            'Attribution shows correlation; incrementality tests estimate cause.',
          ],
          exercise: {
            title: 'Compare reported results with reality',
            steps: [
              'For one period, write down the conversions each ad platform reports.',
              'Write down the real orders or leads from your own system for the same period.',
              'Compare the totals and list reasons for any gap.',
              'Note the attribution model and window each tool uses.',
              'Decide and write down your source of truth for the module project report.',
            ],
          },
          quiz: [
            {
              question: 'Under a last-click model, which touchpoint gets credit for a sale?',
              options: [
                'The first ad the customer saw',
                'Every touchpoint equally',
                'The last click before the purchase',
                'The most expensive channel',
              ],
              answer: 2,
              explain: 'Last click gives 100% of the credit to the final click before the conversion.',
            },
            {
              question:
                'The total of sales reported by all your ad platforms is higher than your real sales. What is the most likely reason?',
              options: [
                'Several platforms are claiming credit for the same sales',
                'Your shop is not recording orders',
                'Ad platforms add fake sales to look better',
              ],
              answer: 0,
              explain:
                'Each platform credits itself under its own rules and windows, so the same sale can be counted more than once.',
            },
          ],
        },
        {
          title: 'A/B tests without fooling yourself',
          minutes: 25,
          summary:
            'An A/B test compares two versions to see which works better. Learn how to set one up fairly and how to avoid the most common ways of reading noise as a result.',
          body: [
            {
              kind: 'p',
              text: 'An **A/B test** shows version A to some people and version B to others, then compares results. It sounds simple, and the setup is. The hard part is reading the result honestly. Small samples, early peeking and too many changes at once make it easy to "prove" whatever you hoped.',
            },
            { kind: 'h', text: 'Set it up fairly' },
            {
              kind: 'list',
              ordered: true,
              items: [
                '**Write a hypothesis first.** "A headline that mentions free delivery will raise the click-through rate, because delivery cost is a common reason people hesitate."',
                '**Change one thing.** If you change the image and the headline together, you will not know which one mattered.',
                '**Choose one main metric** before you start, such as conversion rate or CPA.',
                '**Split traffic randomly** and run both versions at the same time, so day of week and news affect both equally.',
                '**Decide the stopping rule in advance**: a fixed duration or number of conversions.',
              ],
            },
            {
              kind: 'p',
              text: 'Most ad platforms have built-in experiment tools that split audiences for you. Use them when you can; they are fairer than running two ads side by side and letting the system pick a favorite early.',
            },
            { kind: 'h', text: 'Why small numbers lie' },
            {
              kind: 'p',
              text: 'Results always wobble by chance. Look at this made-up early result for two Fern & Pot landing pages:',
            },
            {
              kind: 'table',
              head: ['', 'Visitors', 'Purchases', 'Conversion rate'],
              rows: [
                ['Page A', '120', '3', '2.5%'],
                ['Page B', '115', '6', '5.2%'],
              ],
            },
            {
              kind: 'p',
              text: 'Page B looks twice as good. But the difference is three purchases. One or two lucky orders could create it. With numbers this small, chance alone easily produces gaps like this, so you cannot call a winner yet. As the test runs longer and the counts grow, random swings shrink relative to the totals, and a real difference becomes easier to see.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: '**Do not peek and stop early.** If you check every day and stop the first time B is ahead, you will often pick a "winner" that is only noise. Decide the sample or duration up front and wait.',
            },
            { kind: 'h', text: 'Judging the result' },
            {
              kind: 'p',
              text: 'Statisticians use significance tests and confidence intervals to estimate how likely a difference is to be real. Many free online A/B test calculators will do the math if you enter visitors and conversions for each version. As a practical rule for small advertisers:',
            },
            {
              kind: 'list',
              items: [
                'Wait until each version has a meaningful number of conversions, not just clicks. Dozens per version is a reasonable minimum; more is better.',
                'Run for at least one full week so every day of the week is included.',
                'If the result is unclear, treat it as "no clear difference". Keep the simpler or cheaper version, and test a bigger change next time.',
                'Retest big wins. If a change really works, it should work again.',
              ],
            },
            { kind: 'h', text: 'Writing the decision' },
            {
              kind: 'code',
              lang: 'text',
              caption: 'A one-page campaign report, in outline',
              code: `Goal:        What were we trying to achieve?
What ran:    Campaigns, audiences, ads, budget, dates
Results:     Spend, conversions, CPA, ROAS (source of truth named)
Test:        Hypothesis, versions, sample size, result, confidence
Caveats:     Tracking gaps, attribution model, anything unusual
Decision:    Keep / change / stop - and the next test to run`,
            },
            {
              kind: 'p',
              text: 'A report that ends with a clear decision is worth far more than a dashboard full of numbers. Free courses in [Google Skillshop](https://skillshop.withgoogle.com/) and [Meta Blueprint](https://www.facebook.com/business/learn) include guides to each platform’s experiment tools.',
            },
          ],
          takeaways: [
            'Write a hypothesis and choose one main metric before you start.',
            'Change one thing at a time and run versions at the same time.',
            'Small numbers produce big random swings.',
            'Decide when to stop in advance; do not stop at the first lead.',
            'End every report with a clear decision and the next test.',
          ],
          exercise: {
            title: 'Write a one-page campaign report with a decision',
            steps: [
              'Use data from your own campaign, or the example data from the CTR, CPC, CPA, ROAS lesson.',
              'Fill in each section of the report outline above.',
              'Calculate CPA and ROAS and compare ROAS with your break-even ROAS.',
              'If you ran a test, state the sample sizes and whether the difference is clear or not yet clear.',
              'Write a decision (keep, change or stop) and one next test with its hypothesis.',
            ],
          },
          quiz: [
            {
              question:
                'You test a new ad and change the image, the headline and the audience at once. What is the problem?',
              options: [
                'The test will cost more',
                'You cannot tell which change caused the difference',
                'Platforms do not allow that',
                'Nothing, it is faster to test everything together',
              ],
              answer: 1,
              explain: 'With several changes at once, any difference cannot be credited to one of them.',
            },
            {
              question: 'After two days, version B has 4 purchases and version A has 2. What should you do?',
              options: [
                'Declare B the winner and pause A',
                'Pause both and start over',
                'Keep the test running until the stopping rule you set in advance is reached',
              ],
              answer: 2,
              explain: 'Counts this small are easily driven by chance; stopping early often picks noise.',
            },
          ],
        },
      ],
    },
  ],
};

export default content;
