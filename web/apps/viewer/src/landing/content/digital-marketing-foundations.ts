import type { CourseContent } from '../lesson-types.ts';

const content: CourseContent = {
  slug: 'digital-marketing-foundations',
  modules: [
    // Module 1: The customer journey
    {
      lessons: [
        {
          title: 'Awareness, consideration, decision',
          minutes: 15,
          summary:
            'People rarely buy the first time they hear of you. This lesson splits the path to a purchase into three stages so you can give people what they need at each one.',
          body: [
            {
              kind: 'p',
              text: 'Throughout this course we will follow one small business: **Crumb Corner**, an imagined neighborhood bakery that sells bread, pastries and custom birthday cakes. It has a shop, a simple website and an Instagram account. Every idea you learn, you will see applied to Crumb Corner first, then you will apply it to a business of your own.',
            },
            {
              kind: 'p',
              text: 'The simplest useful model of how people buy has three stages: **awareness**, **consideration** and **decision**. It is a simplification. Real people jump around, skip stages and come back weeks later. But it gives you a shared language for asking "what does this person need from us right now?"',
            },
            { kind: 'h', text: 'Awareness: "I have a need" or "I just heard of you"' },
            {
              kind: 'p',
              text: 'At this stage a person either notices a need ("my daughter turns six next month, I need a cake") or first comes across your brand (a friend posts a photo of a Crumb Corner croissant). They are not ready to buy. They are not even comparing options yet.',
            },
            {
              kind: 'p',
              text: 'What helps here is being visible and useful, not pushy. For Crumb Corner that might be a photo of the morning bake on Instagram, a sign in the window, or a helpful article called "How far ahead should you order a birthday cake?"',
            },
            { kind: 'h', text: 'Consideration: "What are my options?"' },
            {
              kind: 'p',
              text: 'Now the person is actively looking. They compare bakeries, supermarket cakes and maybe baking at home. They look at prices, photos, reviews, opening hours and how far away you are.',
            },
            {
              kind: 'list',
              items: [
                'Clear prices or price ranges, so nobody has to guess.',
                'Photos of real past cakes, with sizes and flavors.',
                'Reviews from real customers on the places people check.',
                'Plain answers to common questions: allergens, delivery, how much notice you need.',
              ],
            },
            { kind: 'h', text: 'Decision: "I will buy from them"' },
            {
              kind: 'p',
              text: 'At the decision stage the person has chosen, or nearly chosen. Your job is to remove friction. Can they order online, or do they have to call during opening hours? Is the order form short? Is it obvious what happens next?',
            },
            {
              kind: 'table',
              head: ['Stage', 'The customer is thinking', 'Crumb Corner example'],
              rows: [
                ['Awareness', '"I need a cake" / "What is that bakery?"', 'Instagram post, window sign, local article'],
                ['Consideration', '"Which option is best for me?"', 'Cake gallery with prices, reviews, FAQ page'],
                ['Decision', '"How do I order?"', 'Short online order form and a confirmation email'],
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Many teams add a fourth and fifth stage after the purchase: **retention** (buying again) and **advocacy** (recommending you). For a bakery these matter a lot, because a regular customer buys every week.',
            },
            { kind: 'h', text: 'Why the stages matter' },
            {
              kind: 'p',
              text: 'The most common beginner mistake is to send the same message to everyone. A "Order now, 10% off!" post means little to someone who has never heard of you. A long article about the history of sourdough is no help to someone who already wants to order. When you know the stage, you can pick the right message, the right channel and the right measure of success.',
            },
            {
              kind: 'p',
              text: 'For more on how people search and decide online, browse the research articles on [Think with Google](https://www.thinkwithgoogle.com/).',
            },
          ],
          takeaways: [
            'The journey has three core stages: awareness, consideration and decision.',
            'Each stage needs a different kind of message and a different measure of success.',
            'Real journeys are messy; the model is a tool for thinking, not a law.',
            'After the purchase, retention and advocacy keep the journey going.',
          ],
          exercise: {
            title: 'Sort your own content by stage',
            steps: [
              'Pick a business: your own, your employer, or an imagined one like Crumb Corner.',
              'List ten things the business already publishes or does: posts, pages, emails, signs, ads.',
              'Label each one Awareness, Consideration or Decision.',
              'Count the labels. Which stage has the least support?',
              'Write one idea that would fill the weakest stage.',
            ],
          },
          quiz: [
            {
              question:
                'A visitor reads a page comparing three cake sizes and their prices. Which stage are they most likely in?',
              options: ['Awareness', 'Consideration', 'Decision', 'Advocacy'],
              answer: 1,
              explain: 'Comparing options and prices is the core activity of the consideration stage.',
            },
            {
              question: 'Which action best helps people at the decision stage?',
              options: [
                'Posting more photos of the shop interior',
                'Writing an article about the history of bread',
                'Running a brand video on a new channel',
                'Shortening the order form and explaining what happens next',
              ],
              answer: 3,
              explain:
                'At the decision stage the person has nearly chosen, so removing friction from buying helps most.',
            },
          ],
        },
        {
          title: 'Touchpoints and moments that matter',
          minutes: 15,
          summary:
            'A touchpoint is any place a person meets your brand. Some of them matter far more than others, and those are where you should spend your effort first.',
          body: [
            {
              kind: 'p',
              text: 'In the last lesson you split the journey into stages. Now zoom in. Inside each stage, a person meets your business in specific places: a search result, a review, a shop window, a delivery box. Each of these is a **touchpoint**.',
            },
            { kind: 'h', text: 'Finding all the touchpoints' },
            {
              kind: 'p',
              text: 'Touchpoints are not only marketing. Anything a customer sees, hears or experiences counts. A useful way to find them is to walk through the journey and ask "where could this person meet us?"',
            },
            {
              kind: 'table',
              head: ['Type', 'What it means', 'Crumb Corner examples'],
              rows: [
                ['Owned', 'You control it', 'Website, Instagram account, shop window, receipts, packaging'],
                [
                  'Earned',
                  'Others create it about you',
                  'Reviews, a mention in a local blog, a friend sharing a photo',
                ],
                ['Paid', 'You pay for the placement', 'A local search ad, a sponsored post, a flyer in a newspaper'],
                ['Human', 'A person represents you', 'The staff at the counter, the phone call to confirm a cake'],
              ],
            },
            {
              kind: 'p',
              text: 'Most small businesses list ten to thirty touchpoints once they look carefully. That is too many to improve at once, which is why the next idea matters.',
            },
            { kind: 'h', text: 'Moments that matter' },
            {
              kind: 'p',
              text: 'A **moment that matters** is a touchpoint where the customer makes a big decision or forms a strong feeling. Get it right and they move forward. Get it wrong and they leave, often for good.',
            },
            {
              kind: 'p',
              text: 'Ask two questions about each touchpoint:',
            },
            {
              kind: 'list',
              ordered: true,
              items: [
                '**How many people pass through it?** A map listing seen by hundreds of people a week matters more than a flyer seen by twenty.',
                '**How much does it change the outcome?** The moment someone reads the order confirmation, or picks up a cake that looks wrong, can win or lose them for years.',
              ],
            },
            {
              kind: 'p',
              text: 'For Crumb Corner, three moments stand out: the map and review listing people see when they search "bakery near me", the cake gallery page where parents decide, and the pickup moment when the cake is handed over. A cracked cake or a long wait at pickup undoes all the good marketing before it.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Do not judge touchpoints only by what you can measure easily. A counter conversation leaves no data in any dashboard, yet it may be the moment that turns a first-time buyer into a regular.',
            },
            { kind: 'h', text: 'Consistency across touchpoints' },
            {
              kind: 'p',
              text: 'People do not see your touchpoints one by one; they see them together. If Instagram shows a cozy, handmade style but the website feels like a cheap template with old prices, trust drops. Check that the basics are the same everywhere: name, logo, opening hours, prices, tone of voice and contact details.',
            },
            {
              kind: 'p',
              text: 'Out-of-date opening hours are one of the most common and most damaging mistakes for local businesses. Someone who walks to a closed shop is unlikely to try again.',
            },
          ],
          takeaways: [
            'A touchpoint is any place a person meets your business, not only ads.',
            'Group touchpoints as owned, earned, paid and human.',
            'Focus first on moments that matter: high traffic or high impact on the decision.',
            'Keep basic facts and tone consistent everywhere.',
          ],
          exercise: {
            title: 'Find your three moments that matter',
            steps: [
              'Write down every touchpoint you can think of for your chosen business, aiming for at least fifteen.',
              'Tag each one as owned, earned, paid or human.',
              'Give each a score from 1 to 3 for how many people see it, and 1 to 3 for how much it affects the decision.',
              'Multiply the two scores and sort the list.',
              'Check the top three yourself, as a customer would, and note one problem in each.',
            ],
          },
          quiz: [
            {
              question: 'A customer leaves a review of Crumb Corner on a map listing. What kind of touchpoint is that?',
              options: ['Earned', 'Owned', 'Paid'],
              answer: 0,
              explain: 'The bakery did not create or pay for the review; a customer created it, so it is earned.',
            },
            {
              question: 'Which two questions help you decide whether a touchpoint is a moment that matters?',
              options: [
                'How old is it, and who designed it?',
                'How much did it cost, and is it on social media?',
                'How many people pass through it, and how much does it change the outcome?',
                'Is it digital, and can it be automated?',
              ],
              answer: 2,
              explain: 'Reach and impact together tell you where improvement will make the biggest difference.',
            },
          ],
        },
        {
          title: 'Mapping a journey',
          minutes: 20,
          summary:
            'A journey map puts stages, actions, touchpoints, feelings and problems on one page. You will learn a simple format and fill it in for a real purchase.',
          body: [
            {
              kind: 'p',
              text: 'A **customer journey map** is a picture of what one type of customer does, thinks and feels on the way to a purchase and after it. It brings together everything from the last two lessons. Its real value is that it shows the gaps: places where people get stuck, confused or annoyed.',
            },
            { kind: 'h', text: 'The rows of a simple map' },
            {
              kind: 'p',
              text: 'Most maps are a grid. The columns are the stages. The rows are the things you want to understand at each stage. A good starting set of rows is:',
            },
            {
              kind: 'list',
              items: [
                '**Goal**: what the customer wants to achieve at this stage.',
                '**Actions**: what they actually do.',
                '**Touchpoints**: where they meet you, or a competitor.',
                '**Thoughts and feelings**: what is on their mind, including worries.',
                '**Pain points**: what slows them down or puts them off.',
                '**Opportunities**: what you could change to help.',
              ],
            },
            { kind: 'h', text: 'A worked example: ordering a birthday cake' },
            {
              kind: 'p',
              text: "Here is a short map for Crumb Corner. The customer is a parent ordering a cake for a child's party. Everything in it is an example built for this lesson, not real research.",
            },
            {
              kind: 'table',
              head: ['', 'Awareness', 'Consideration', 'Decision', 'After purchase'],
              rows: [
                [
                  'Actions',
                  'Searches "birthday cake near me" on a phone',
                  'Looks at photos and prices on three bakery sites',
                  'Fills in an order form, pays a deposit',
                  'Picks up the cake, posts party photos',
                ],
                [
                  'Feelings',
                  'Busy, a bit stressed',
                  'Unsure about price and lead time',
                  'Worried the cake will not look like the photo',
                  'Relieved, proud',
                ],
                [
                  'Pain points',
                  'Map listing has no photos',
                  'No prices on the site, must call',
                  'No confirmation email',
                  'Nothing asks them to review or reorder',
                ],
                [
                  'Opportunities',
                  'Add cake photos to the listing',
                  'Publish a price range per size',
                  'Send a confirmation with a sketch and pickup time',
                  'Send a thank-you message with a review link',
                ],
              ],
            },
            {
              kind: 'p',
              text: 'Notice that the opportunities row turns the map into a to-do list. That is the point. A map that only describes the journey and changes nothing is decoration.',
            },
            { kind: 'h', text: 'How to gather the information' },
            {
              kind: 'p',
              text: 'Guessing is a fine first draft, but check your guesses. Cheap ways to do that:',
            },
            {
              kind: 'list',
              items: [
                'Talk to five recent customers for ten minutes each. Ask them to tell you the story of their last purchase, step by step.',
                'Ask the staff who talk to customers which questions come up again and again.',
                "Read your own reviews and your competitors' reviews, and note recurring praise and complaints.",
                'Go through the journey yourself on a phone, as a stranger would, and write down every moment you hesitate.',
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Map one type of customer and one goal at a time. "A parent ordering a party cake" and "an office worker buying a morning coffee" have very different journeys. One map that tries to cover both helps neither.',
            },
          ],
          takeaways: [
            'A journey map shows actions, feelings and pain points across the stages.',
            'Always end the map with opportunities, so it becomes a list of changes.',
            'Check your guesses with customers, staff, reviews and your own walk-through.',
            'Make one map per customer type and goal.',
          ],
          exercise: {
            title: 'Module project: a journey map for one product you use',
            steps: [
              'Pick a product or service you bought in the last three months, and choose a clear goal (for example "book a haircut").',
              'Draw a grid with the stages as columns: awareness, consideration, decision, after purchase.',
              'Fill in the actions, touchpoints and feelings rows from memory, as honestly as you can.',
              'Mark at least three pain points you experienced.',
              'For each pain point, write one concrete opportunity the business could act on.',
              'Circle the one change you think would help the most, and write two sentences on why.',
            ],
          },
          quiz: [
            {
              question: 'Which row turns a journey map into something the team can act on?',
              options: ['Feelings', 'Actions', 'Opportunities', 'Touchpoints'],
              answer: 2,
              explain: 'The opportunities row lists concrete changes, which turns the description into a plan.',
            },
            {
              question: 'Why should you map one customer type and one goal at a time?',
              options: [
                'Because different customers and goals have different journeys, and mixing them blurs the map',
                'Because maps with more than one customer type are not allowed',
                'Because software tools only support one persona',
              ],
              answer: 0,
              explain:
                'Different goals lead to different actions and pain points; mixing them hides the specific problems.',
            },
          ],
        },
      ],
    },
    // Module 2: Channels at a glance
    {
      lessons: [
        {
          title: 'Search and content',
          minutes: 18,
          summary:
            'Search engines connect people with answers at the very moment they are looking. Content gives them something worth finding.',
          body: [
            {
              kind: 'p',
              text: 'A **channel** is a route you use to reach people. In this module you will tour the four big families of digital channels. None is "best". Each fits some goals and stages better than others. We start with search and content, because they work together.',
            },
            { kind: 'h', text: 'How search fits the journey' },
            {
              kind: 'p',
              text: 'Search is special because the person tells you what they want. Someone typing "gluten free bread near me" has a clear need right now. That makes search strong at the consideration and decision stages, and useful at awareness for question-style searches like "how to store sourdough".',
            },
            {
              kind: 'p',
              text: 'There are two ways to appear in search results:',
            },
            {
              kind: 'list',
              items: [
                '**Organic results**: the unpaid listings. You earn them with useful pages that search engines can understand. This work is called search engine optimization (SEO).',
                '**Paid search ads**: listings marked as sponsored, which you pay for, usually per click. They can appear quickly but stop when you stop paying.',
              ],
            },
            {
              kind: 'p',
              text: 'For a local business there is a third place: the map listing, often called a business profile. For Crumb Corner it may matter more than the website, because it shows hours, directions, photos and reviews right on the results page.',
            },
            { kind: 'h', text: 'Content: the reason to be found' },
            {
              kind: 'p',
              text: '**Content marketing** means creating useful material (articles, guides, videos, recipes, checklists) that your audience wants anyway. Good content answers real questions. It earns attention instead of buying it.',
            },
            {
              kind: 'table',
              head: ['Question people search', 'Stage', 'Possible Crumb Corner content'],
              rows: [
                ['how to keep bread fresh', 'Awareness', 'A short guide with storage tips'],
                ['birthday cake prices', 'Consideration', 'A cake page with sizes and price ranges'],
                ['crumb corner opening hours', 'Decision', 'An accurate hours and location page'],
              ],
            },
            { kind: 'h', text: 'Strengths and limits' },
            {
              kind: 'list',
              items: [
                '**Strength**: content keeps working after you publish it. A helpful page can bring visitors for years.',
                '**Strength**: you meet people when they are already interested.',
                '**Limit**: organic results take time, often months, and there is no guaranteed position.',
                '**Limit**: content only works if it is genuinely better or more useful than what already exists.',
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: "Google publishes a free, plain-language guide to how it sees websites. It is worth reading early, and the [Skillshop courses](https://skillshop.withgoogle.com/) cover Google's ad tools if you want to explore the paid side.",
            },
            { kind: 'h', text: 'Formats that work well for small businesses' },
            {
              kind: 'p',
              text: 'Content does not have to mean long blog posts. Pick formats that match the question and that you can make well with the time you have.',
            },
            {
              kind: 'list',
              items: [
                '**Answer pages**: one clear page per common question, such as "Do you make vegan cakes?" or "How much notice do you need?"',
                '**How-to guides**: step-by-step help, such as "How to freeze and reheat sourdough".',
                '**Galleries with context**: photos of past work with sizes, flavors and price ranges, so a picture also answers questions.',
                '**Short videos**: a 30-second clip of shaping a loaf can be reused on the website and on social media.',
              ],
            },
            {
              kind: 'p',
              text: 'Start with the questions customers already ask your staff. Each one is a piece of content waiting to be written, and you already know the answer.',
            },
          ],
          takeaways: [
            'Search reaches people at the moment they express a need.',
            'You can appear organically (SEO), through paid ads, or in local map listings.',
            'Content gives people a reason to find you and keeps working over time.',
            'Organic search is slow but lasting; paid search is fast but stops when spending stops.',
          ],
          exercise: {
            title: 'Search like your customer',
            steps: [
              'Write five searches a customer of your chosen business might type, from early questions to "buy" searches.',
              'Run each search on your phone and note who appears: ads, map listings, organic results.',
              'For each search, note whether your business (or the one you studied) appears at all.',
              'Pick one search where it does not appear and describe a page or piece of content that could earn a place.',
            ],
          },
          quiz: [
            {
              question: 'What is the main difference between organic results and paid search ads?',
              options: [
                'Organic results only appear on mobile',
                'Paid ads are earned with good content',
                'Organic results are unpaid and earned; ads are paid placements that stop when spending stops',
                'There is no difference',
              ],
              answer: 2,
              explain:
                'Organic listings are earned through useful, understandable pages; ads are bought and disappear without budget.',
            },
            {
              question: 'Which is a realistic limit of organic search?',
              options: [
                'It usually takes time to see results',
                'It stops working the day you stop paying',
                'It cannot reach people who are ready to buy',
              ],
              answer: 0,
              explain: 'Organic visibility builds over weeks or months, and no position is guaranteed.',
            },
          ],
        },
        {
          title: 'Social and community',
          minutes: 16,
          summary:
            'Social platforms help people discover you and keep you in their mind. Communities turn customers into a group that talks to each other.',
          body: [
            {
              kind: 'p',
              text: 'Social media is where many people spend a large part of their screen time, so it is tempting to be everywhere. A better approach is to understand what social channels are good at, and choose one or two where your audience already is.',
            },
            { kind: 'h', text: 'What social is good at' },
            {
              kind: 'list',
              items: [
                "**Discovery**: people come across you without searching, often through a friend's share or a recommendation feed.",
                '**Staying top of mind**: regular posts remind existing customers that you exist.',
                '**Showing personality**: behind-the-scenes clips, faces and stories build trust in a way a price list cannot.',
                '**Two-way conversation**: comments and messages let people ask questions and give feedback.',
              ],
            },
            {
              kind: 'p',
              text: 'Social is usually weaker at the decision stage. People scrolling a feed are rarely in "buy now" mode. That is fine. Treat social as a way to build awareness and familiarity, and make sure there is a clear, easy path to order when someone is ready.',
            },
            { kind: 'h', text: 'Organic reach and paid reach' },
            {
              kind: 'p',
              text: 'Your posts are not shown to all your followers. Each platform decides what to show using its own ranking systems, and these change often. This means organic reach (unpaid) can be unpredictable. Most platforms also sell ads that let you reach chosen audiences, which we cover in the paid advertising lesson.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'You do not own your followers. A platform can change its rules, its feed or your account at any time. Always give your best followers a way to join something you own too, such as an email list.',
            },
            { kind: 'h', text: 'Community: from audience to group' },
            {
              kind: 'p',
              text: 'An audience listens to you. A **community** also talks to each other. Communities are slower to build but very loyal. For Crumb Corner, community could look like a monthly sourdough class, a group chat for regulars who want to hear about the weekend special first, or a yearly "bake your best loaf" day.',
            },
            {
              kind: 'table',
              head: ['Idea', 'Effort', 'What it builds'],
              rows: [
                ['Post the morning bake daily', 'Low', 'Awareness and habit'],
                ['Reply to every comment within a day', 'Low', 'Trust and goodwill'],
                ["Share customers' photos (with permission)", 'Low', 'Social proof'],
                ['Run a monthly class', 'High', 'A real community and word of mouth'],
              ],
            },
            { kind: 'h', text: 'Choosing a platform' },
            {
              kind: 'p',
              text: 'Ask where your customers already spend time, what format you can produce regularly (photos, short videos, longer posts), and how much time you really have each week. A consistent presence on one platform usually beats a rushed presence on four. Free courses on [HubSpot Academy](https://academy.hubspot.com/) cover social media strategy in more depth.',
            },
            { kind: 'h', text: 'A simple weekly rhythm' },
            {
              kind: 'p',
              text: 'Consistency matters more than volume. A small, repeatable plan is easier to keep than a burst of daily posts that stops after two weeks. Here is an example rhythm Crumb Corner could keep in about ninety minutes a week:',
            },
            {
              kind: 'list',
              items: [
                "Monday: a photo of the week's special, with the days it is available.",
                'Wednesday: a short behind-the-scenes clip, such as shaping loaves at 5 am.',
                'Friday: a customer photo (shared with permission) or a finished celebration cake.',
                'Every day: five minutes to reply to comments and messages.',
              ],
            },
            {
              kind: 'p',
              text: 'After a month, look back. Which posts led to comments, messages or visits to the order page? Do more of those and drop the rest.',
            },
          ],
          takeaways: [
            'Social is strongest for discovery, staying top of mind and showing personality.',
            'Organic reach is decided by each platform and can change without warning.',
            'Build something you own, like an email list, alongside your social presence.',
            'Pick one or two platforms you can keep up with, instead of all of them.',
          ],
          exercise: {
            title: 'Audit one social account',
            steps: [
              'Pick a small business you like and open one of its social accounts.',
              'Read its last fifteen posts and sort them into: product, behind the scenes, customer stories, offers, other.',
              'Note which posts get the most comments, not only likes.',
              'Check whether the profile makes it easy to buy or contact them.',
              'Write three ideas for posts the business could add next month.',
            ],
          },
          quiz: [
            {
              question: 'Which stage of the journey is social media usually strongest at?',
              options: ['Decision', 'Awareness and familiarity', 'Payment', 'Delivery'],
              answer: 1,
              explain:
                'Most people scroll feeds without a plan to buy, so social is best at being discovered and remembered.',
            },
            {
              question: 'Why should you also invite followers to something you own, like an email list?',
              options: [
                'Because email is always cheaper than social',
                'Because platforms forbid business accounts',
                'Because emails are never ignored',
                'Because a platform can change its rules or reach at any time',
              ],
              answer: 3,
              explain: 'You rent your audience on a platform; owned channels protect you from sudden changes.',
            },
          ],
        },
        {
          title: 'Email and retention',
          minutes: 18,
          summary:
            'Keeping a customer is usually easier than finding a new one. Email is the classic owned channel for staying in touch with people who already know you.',
          body: [
            {
              kind: 'p',
              text: 'Most marketing talk is about getting new customers. But for many businesses, especially a bakery, the real value comes from people who come back again and again. **Retention** means keeping customers buying. Email is one of the most reliable tools for it, because you own the list and the message goes straight to the person.',
            },
            { kind: 'h', text: 'Building a list the right way' },
            {
              kind: 'p',
              text: 'People must choose to join your list. In many countries this is also the law: rules such as GDPR in the EU and CAN-SPAM in the US set requirements for consent, identifying yourself and offering an easy way to unsubscribe. The details differ by country, so check the rules where you and your customers are.',
            },
            {
              kind: 'list',
              items: [
                'Offer a clear reason to join: "Hear about the weekend special on Thursday" beats "Subscribe to our newsletter".',
                'Ask at natural moments: after an online order, on the receipt, at the counter with a QR code.',
                'Never buy email lists or add people who did not ask.',
                'Put an unsubscribe link in every email and honor it.',
              ],
            },
            { kind: 'h', text: 'The main types of email' },
            {
              kind: 'table',
              head: ['Type', 'Sent when', 'Crumb Corner example'],
              rows: [
                ['Welcome', 'Someone joins the list', 'Thanks for joining, here is what we bake each day'],
                ['Transactional', 'An action happens', 'Order confirmation with pickup time'],
                ['Newsletter', 'On a regular schedule', "Thursday email: this weekend's specials"],
                [
                  'Triggered',
                  'A date or behavior',
                  "A reminder two weeks before a child's birthday, if the parent asked for it",
                ],
              ],
            },
            { kind: 'h', text: 'Anatomy of a good email' },
            {
              kind: 'p',
              text: 'Short, specific and with one main action. Here is an example newsletter for Crumb Corner:',
            },
            {
              kind: 'code',
              lang: 'text',
              caption: 'Example newsletter (fictional)',
              code: `Subject: This Saturday only: cardamom buns are back
Preview: Baked from 7 am. Order ahead and skip the line.

Hi Sam,

The cardamom buns you asked for are back this Saturday.
We bake one batch, and last time it sold out by 10 am.

Want to be sure of yours? Order ahead and pick up any time
before noon.

[Order cardamom buns]

See you Saturday,
Mai at Crumb Corner

You are getting this because you joined our list in the shop.
Unsubscribe | 12 Elm Street`,
            },
            {
              kind: 'list',
              items: [
                'The **subject line** says exactly what is inside.',
                'The **preview text** adds a reason to open.',
                'There is **one call to action**, written as a clear button.',
                'The footer says why they got it and how to leave.',
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Send less, but make each email worth opening. A list that trusts you to send only useful things stays engaged much longer than a list you email every day.',
            },
            { kind: 'h', text: 'Measuring email' },
            {
              kind: 'p',
              text: 'Email tools report a few standard numbers. Use them to compare your own emails over time, not to chase a "good" number from elsewhere.',
            },
            {
              kind: 'list',
              items: [
                '**Click rate**: the share of recipients who clicked a link. This is usually the most useful sign of interest.',
                '**Open rate**: the share who opened. Treat it with care, because some email apps load emails automatically, which can make open rates look higher than they really are.',
                '**Unsubscribe rate**: if it jumps after an email, ask whether the content or frequency was off.',
                '**Orders or bookings**: the result you really care about. Use tracked links so you can see which emails lead to orders.',
              ],
            },
          ],
          takeaways: [
            'Retention means keeping existing customers buying, and it is often where the profit is.',
            'Email is an owned channel: nobody else decides whether your subscribers see it.',
            'Only email people who asked, and always include a working unsubscribe link.',
            'Each email should have one clear purpose and one main call to action.',
          ],
          exercise: {
            title: 'Write a welcome email',
            steps: [
              'Decide what your chosen business would promise new subscribers, in one sentence.',
              'Write a subject line under 50 characters and a preview line that adds a reason to open.',
              'Write a body of no more than 100 words that welcomes, sets expectations and offers one action.',
              'Add a footer that says why they received the email and how to unsubscribe.',
              'Read it aloud. Cut every sentence that does not help the reader.',
            ],
          },
          quiz: [
            {
              question: 'Which email is a transactional email?',
              options: ['A weekly newsletter', 'A holiday promotion', 'An order confirmation with the pickup time'],
              answer: 2,
              explain: 'Transactional emails are triggered by an action the person took, like placing an order.',
            },
            {
              question: 'What is the best way to grow an email list?',
              options: [
                'Offer a clear reason to join and ask at natural moments',
                'Buy a list of local email addresses',
                'Add every customer who ever paid by card',
                'Hide the unsubscribe link so fewer people leave',
              ],
              answer: 0,
              explain:
                'Consent is required in many places, and people who chose to join are far more likely to read and act.',
            },
          ],
        },
        {
          title: 'Paid advertising',
          minutes: 20,
          summary:
            'Ads let you buy attention quickly and target it precisely. You will learn the main ad types, how pricing works and how to avoid wasting money.',
          body: [
            {
              kind: 'p',
              text: 'Paid advertising is the fastest way to put your message in front of people. You can launch a campaign today and see visitors this afternoon. The trade-off is simple: when you stop paying, the visitors stop too. Used well, ads speed up what is already working. Used badly, they burn money on people who were never going to buy.',
            },
            { kind: 'h', text: 'The main types of digital ads' },
            {
              kind: 'table',
              head: ['Type', 'Where it shows', 'Best for'],
              rows: [
                [
                  'Search ads',
                  'Search results, matched to what someone typed',
                  'People who already have a need (consideration, decision)',
                ],
                [
                  'Social ads',
                  'Feeds and stories on social platforms',
                  'Reaching new people by interest, location or age (awareness)',
                ],
                ['Display ads', 'Banners on websites and apps', 'Broad reach and reminders'],
                ['Video ads', 'Before or within videos', 'Telling a story, building awareness'],
                ['Retargeting', 'Any of the above, shown to past visitors', 'Bringing back people who showed interest'],
              ],
            },
            { kind: 'h', text: 'How you pay' },
            {
              kind: 'p',
              text: 'Most ad platforms run auctions. You set a budget and a bid strategy, and the platform decides when and where your ad appears. Common pricing models are:',
            },
            {
              kind: 'list',
              items: [
                '**CPC (cost per click)**: you pay when someone clicks. Common for search ads.',
                '**CPM (cost per mille)**: you pay per thousand times the ad is shown. Common for awareness campaigns.',
                '**CPA (cost per acquisition)**: you tell the platform to aim for a target cost per sale or sign-up, and it adjusts bids automatically.',
              ],
            },
            {
              kind: 'p',
              text: 'Here is a worked example with made-up numbers. Crumb Corner spends $200 on search ads for "birthday cake" searches in its town. The ads get 160 clicks, so the cost per click is $200 ÷ 160 = $1.25. Eight of those visitors order a cake, so the cost per order is $200 ÷ 8 = $25. If an average cake brings $30 of profit, the campaign earns a little more than it costs. If it brings $15, it loses money.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Always compare cost per sale with profit per sale, not with the price. A $25 cost per order looks fine for a $60 cake, but if your profit on that cake is $20, you are paying to lose $5.',
            },
            { kind: 'h', text: 'Targeting, briefly' },
            {
              kind: 'p',
              text: 'Targeting decides who can see your ad. For a local bakery, location is the most important setting: there is no point showing cake ads to people two hours away. Other common options include keywords (for search), interests, age ranges and lists of past visitors. Note that platforms have limited some targeting options over time for privacy reasons, so expect less precise targeting than in the past.',
            },
            { kind: 'h', text: 'A safe way to start' },
            {
              kind: 'list',
              ordered: true,
              items: [
                'Make sure the page the ad links to is good. Ads cannot fix a confusing order page.',
                'Set up tracking first, so you know which clicks lead to orders.',
                'Start small, with one clear goal and one audience.',
                'Run it long enough to learn, then keep what works and stop what does not.',
              ],
            },
            {
              kind: 'p',
              text: "Google's free [Skillshop courses](https://skillshop.withgoogle.com/) teach its ad platform step by step if you want to go deeper.",
            },
          ],
          takeaways: [
            'Ads buy speed and precision, but results stop when spending stops.',
            'Search ads catch existing demand; social and display ads create awareness.',
            'Know your pricing model: CPC, CPM or CPA.',
            'Judge campaigns by cost per sale against profit per sale.',
            'Fix the landing page and tracking before spending money.',
          ],
          exercise: {
            title: 'Module project: a channel shortlist with reasons',
            steps: [
              'List the four channel families: search and content, social and community, email, paid ads.',
              'For your chosen business, write which journey stage each channel would mainly serve.',
              'Estimate the effort (hours a week) and money each would need, as low, medium or high.',
              'Pick the two channels you would start with, and write three sentences on why for each.',
              'Name one channel you would deliberately not use yet, and explain why.',
            ],
          },
          quiz: [
            {
              question: 'An ad campaign costs $300 and leads to 12 sales. What is the cost per sale?',
              options: ['$12', '$36', '$25', '$300'],
              answer: 2,
              explain: '$300 divided by 12 sales is $25 per sale.',
            },
            {
              question: 'Which ad type is best at reaching people who already have a clear need?',
              options: ['Search ads', 'Display banners', 'Video ads before unrelated videos'],
              answer: 0,
              explain: 'Search ads are matched to what someone is actively looking for, so they reach existing demand.',
            },
          ],
        },
      ],
    },
    // Module 3: Positioning and audience
    {
      lessons: [
        {
          title: 'Who it is for and why now',
          minutes: 15,
          summary:
            'Trying to appeal to everyone usually appeals to no one. You will learn to choose a target audience and spot the triggers that make people act.',
          body: [
            {
              kind: 'p',
              text: 'Ask a small business owner "who are your customers?" and you will often hear "everyone". It feels safe, but it makes marketing vague. You cannot write a message that speaks to a student, a retiree and a busy parent at the same time. Choosing a focus does not mean turning other people away. It means deciding who you design your marketing for.',
            },
            { kind: 'h', text: 'Segments: splitting the market' },
            {
              kind: 'p',
              text: 'A **segment** is a group of people with something important in common. You can split a market in several ways:',
            },
            {
              kind: 'table',
              head: ['Way to split', 'Question', 'Crumb Corner example'],
              rows: [
                ['Geographic', 'Where are they?', 'Lives or works within a 15-minute walk'],
                ['Demographic', 'Who are they?', 'Parents of young children'],
                ['Behavioral', 'What do they do?', 'Buys bread several times a week'],
                ['Needs-based', 'What problem do they have?', 'Needs a celebration cake without the stress'],
              ],
            },
            {
              kind: 'p',
              text: 'Needs-based segments are often the most useful, because they tell you what to say. "Parents aged 30 to 45" is a description. "Parents who want a great party cake but have no time to bake" is a reason to buy.',
            },
            { kind: 'h', text: 'Choosing a target' },
            {
              kind: 'p',
              text: 'Score each segment on a few questions, then pick one or two to focus on:',
            },
            {
              kind: 'list',
              items: [
                '**Size**: are there enough of these people nearby, or online if you ship?',
                '**Value**: how much do they spend, and how often?',
                '**Fit**: are you genuinely good at what they need?',
                '**Reach**: can you get your message to them at a reasonable cost?',
              ],
            },
            {
              kind: 'p',
              text: 'Crumb Corner might pick two targets: nearby daily bread buyers (high frequency) and local parents ordering celebration cakes (high value). Both fit what the bakery does best.',
            },
            { kind: 'h', text: 'Why now: triggers' },
            {
              kind: 'p',
              text: 'People do not buy because they are in a segment. They buy because something happened. A **trigger** is the event that turns a vague interest into action. Knowing triggers tells you when to show up.',
            },
            {
              kind: 'list',
              items: [
                'A birthday, holiday or anniversary is coming.',
                'They just moved to the area and need a new "usual" bakery.',
                'Their current option let them down (closed, changed recipe, raised prices).',
                'They are hosting guests this weekend.',
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Ask recent customers "what made you start looking?" The answer reveals triggers you can plan around, such as a "new to the neighborhood?" card or a reminder before the holidays.',
            },
            { kind: 'h', text: 'Checking your choice' },
            {
              kind: 'p',
              text: 'Once you choose a target, test it against what you see every day. Look at your last thirty orders or customers. How many fit the segment? If almost none do, either the segment is wrong or your marketing is not reaching them yet, and both are worth knowing.',
            },
            {
              kind: 'p',
              text: 'Also check that the choice is something you can act on. "People who like good food" is too broad to change any decision. "Parents within a 15-minute walk who need a party cake" tells you where to advertise, what photos to show and which questions to answer on your website.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Choosing a focus is about where you put your marketing effort. It should never mean treating other customers worse at the counter.',
            },
          ],
          takeaways: [
            'Marketing to everyone makes your message vague.',
            'Segment by location, demographics, behavior and, most usefully, needs.',
            'Pick targets that are large enough, valuable, a good fit and reachable.',
            'Triggers explain why someone acts now, and tell you when to show up.',
          ],
          exercise: {
            title: 'Pick a target and its triggers',
            steps: [
              'Write four possible segments for your chosen business, at least one of them needs-based.',
              'Score each from 1 to 5 on size, value, fit and reach.',
              'Choose the top one or two and write them as a single sentence each.',
              'List three triggers that make people in your top segment start looking.',
              'For each trigger, note one place or moment you could show up.',
            ],
          },
          quiz: [
            {
              question: 'Which is a needs-based segment?',
              options: [
                'People aged 25 to 34',
                'People living in the north of the city',
                'People who need a party cake but have no time to bake',
                'People who use an iPhone',
              ],
              answer: 2,
              explain: 'It describes a problem the person has, which tells you what message will help.',
            },
            {
              question: 'What is a trigger?',
              options: [
                'An event that turns interest into action, like an upcoming birthday',
                'A button on an order form',
                'A type of paid ad',
              ],
              answer: 0,
              explain: 'Triggers are the events that make people start looking or buying right now.',
            },
          ],
        },
        {
          title: 'Writing a persona that helps decisions',
          minutes: 18,
          summary:
            'A persona is a short, realistic profile of one target customer. Good personas are built from evidence and help a team decide what to do.',
          body: [
            {
              kind: 'p',
              text: 'A **persona** is a fictional character who stands for a real group of customers. It gives the team a shared picture: instead of "our target segment", you can ask "would Priya care about this?" A persona is only useful if it changes decisions. Many personas fail because they are full of trivia and empty of insight.',
            },
            { kind: 'h', text: 'What to include, and what to leave out' },
            {
              kind: 'table',
              head: ['Useful', 'Usually useless'],
              rows: [
                ['Goals related to what you sell', 'Favorite color'],
                ['Frustrations with current options', 'Exact age to the year'],
                ['Triggers that make them start looking', 'A long invented life story'],
                ['Where they look for information', 'Hobbies that have nothing to do with the purchase'],
                ['What would stop them buying', 'A stock photo chosen to look nice'],
              ],
            },
            {
              kind: 'p',
              text: 'A rule of thumb: for every line, ask "if this were different, would we do anything differently?" If the answer is no, delete it.',
            },
            { kind: 'h', text: 'A template' },
            {
              kind: 'code',
              lang: 'text',
              caption: 'Persona template',
              code: `Name and one-line summary:
Situation (only what affects the purchase):
Goal (what they are trying to get done):
Triggers (what makes them start looking):
Current options and frustrations:
Where they look and who they trust:
Doubts that could stop them:
What success looks like for them:
Evidence (where each point came from):`,
            },
            { kind: 'h', text: 'A worked example' },
            {
              kind: 'code',
              lang: 'text',
              caption: 'Example persona for Crumb Corner (fictional)',
              code: `Name: "Party-planning Priya" - busy parent who wants a
  special cake without the stress.
Situation: Works full time, two kids under ten, lives
  ten minutes away.
Goal: A cake that looks great in photos, tastes good to
  kids and adults, and is ready on time.
Triggers: Child's birthday 3-4 weeks away; school event.
Current options: Supermarket cakes (cheap but plain),
  baking herself (no time), a bakery across town (far).
Where she looks: Searches on her phone, asks other
  parents in a school group chat, reads map reviews.
Doubts: Price unknown until she calls; worried about
  allergens; not sure how much notice is needed.
Success: Kids are excited, the cake is in every photo,
  nobody has a reaction, she did not have to chase anyone.
Evidence: 6 customer chats, staff notes on common
  questions, 40 reviews read.`,
            },
            {
              kind: 'p',
              text: 'Look at how the persona leads straight to decisions. Priya does not know prices, so publish price ranges. She worries about allergens, so list them clearly. She trusts other parents, so make it easy to share a cake photo and leave a review.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'A persona invented at a desk is a guess wearing a name tag. Base it on real conversations, reviews and data, and write down your evidence so others can challenge it. Update it when you learn something new.',
            },
            { kind: 'h', text: 'How many personas?' },
            {
              kind: 'p',
              text: 'Start with one for each target segment you chose in the last lesson, so one or two. More than three or four becomes hard for a small team to keep in mind. [HubSpot Academy](https://academy.hubspot.com/) has free lessons on building personas from customer interviews.',
            },
          ],
          takeaways: [
            'A persona is a short profile of one target customer that guides decisions.',
            'Keep only details that would change what you do.',
            'Focus on goals, triggers, frustrations, information sources and doubts.',
            'Build personas from evidence and record where each point came from.',
          ],
          exercise: {
            title: 'Interview, then write',
            steps: [
              'Talk to three people who match your target segment, for about ten minutes each.',
              'Ask about their last purchase in your category: what started it, what they compared, what almost stopped them.',
              'Note phrases they use, word for word.',
              'Fill in the persona template using only what you heard or can support.',
              'Underline three decisions the persona suggests for your marketing.',
            ],
          },
          quiz: [
            {
              question: 'Which detail is most useful in a persona for a bakery?',
              options: [
                'Their favorite movie',
                'Their exact birthday',
                'The color of their car',
                'What stops them ordering a cake online',
              ],
              answer: 3,
              explain: 'Doubts and barriers point directly to things the bakery can fix.',
            },
            {
              question: 'What makes a persona trustworthy?',
              options: [
                'A professional photo',
                'It is based on real evidence such as interviews and reviews',
                'It is at least two pages long',
              ],
              answer: 1,
              explain: "Evidence keeps a persona grounded in reality rather than the team's assumptions.",
            },
          ],
        },
        {
          title: 'Value proposition',
          minutes: 20,
          summary:
            'Your value proposition says why your target customer should choose you over the alternatives. You will write one, and a positioning statement to go with it.',
          body: [
            {
              kind: 'p',
              text: 'You know who you are for. Now you need to say why they should choose you. A **value proposition** is a clear promise of the value a customer gets from you, written from their point of view. It is not a slogan. It is the idea behind your headlines, your homepage and what your staff say at the counter.',
            },
            { kind: 'h', text: 'Three ingredients' },
            {
              kind: 'list',
              ordered: true,
              items: [
                "**The customer's goal or problem**: taken from your persona.",
                '**What you offer**: the product or service, described by its benefit, not only its features.',
                '**Why you rather than the alternatives**: what you do better or differently, compared with what they would do otherwise.',
              ],
            },
            {
              kind: 'p',
              text: 'Remember that the alternative is not always a competitor. For a party cake, the alternatives include a supermarket cake, baking at home, or no cake at all.',
            },
            { kind: 'h', text: 'Features versus benefits' },
            {
              kind: 'table',
              head: ['Feature (what it is)', 'Benefit (what it does for me)'],
              rows: [
                ['Order online in 2 minutes', 'You can sort the cake out on your lunch break'],
                ['Allergens listed for every cake', 'You know it is safe before you order'],
                ['Baked the morning of pickup', 'It tastes fresh at the party, not two days old'],
              ],
            },
            {
              kind: 'p',
              text: 'Benefits connect to what the customer wants. Features prove the benefit is real. You usually need both: lead with the benefit and support it with the feature.',
            },
            { kind: 'h', text: 'The positioning statement' },
            {
              kind: 'p',
              text: "A **positioning statement** is an internal sentence that pins down your place in the customer's mind. Customers never see it directly. It guides everything they do see. A common template:",
            },
            {
              kind: 'code',
              lang: 'text',
              caption: 'Positioning statement template',
              code: `For [target customer]
who [need or problem],
[brand] is the [category]
that [main benefit].
Unlike [main alternative],
we [key difference and proof].`,
            },
            {
              kind: 'code',
              lang: 'text',
              caption: 'Example for Crumb Corner (fictional)',
              code: `For busy local parents
who want a special birthday cake without the stress,
Crumb Corner is the neighborhood bakery
that makes party cakes simple to order and lovely to share.
Unlike supermarket cakes,
we bake each cake fresh on the morning of pickup,
list every allergen, and let you order online in minutes.`,
            },
            {
              kind: 'p',
              text: 'From that statement, customer-facing lines follow naturally. A homepage headline could be "Party cakes, baked fresh the morning you pick them up." A subheading could be "Order online in minutes. Every allergen listed."',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Test your value proposition with the "so what?" test. Read it to someone in your target group. If they shrug, it is too vague. If they ask a follow-up question like "how far ahead do I order?", you have their interest.',
            },
            { kind: 'h', text: 'Common mistakes' },
            {
              kind: 'list',
              items: [
                '**Being vague**: "Quality you can taste" could describe any bakery in the world. Ask "could a competitor say exactly the same?" If yes, be more specific.',
                '**Listing everything**: ten benefits blur together. Pick the one or two that matter most to your persona.',
                '**Promising what you cannot prove**: if you say "fresh every morning", it must be true every morning.',
                '**Talking about yourself**: "We are passionate bakers since 2010" is about you. Turn it into what the customer gets.',
              ],
            },
            {
              kind: 'p',
              text: 'A good value proposition can be checked in the real world. Customers should be able to see the promise in your photos, your reviews and their own experience.',
            },
          ],
          takeaways: [
            "A value proposition is a promise of value, written from the customer's view.",
            "Combine the customer's goal, your offer and why you beat the alternatives.",
            'Lead with benefits and use features as proof.',
            'The positioning statement is internal and guides all customer-facing copy.',
          ],
          exercise: {
            title: 'Module project: a positioning statement and one persona',
            steps: [
              'Take the persona you wrote in the previous lesson and refine it with anything new you learned.',
              'List the persona\'s top three alternatives to your business, including "do nothing" if it applies.',
              'Write three features and turn each into a benefit.',
              'Fill in the positioning statement template.',
              'Write a homepage headline and subheading based on it.',
              'Show both to one person from the target group and note their reaction.',
            ],
          },
          quiz: [
            {
              question: 'Which sentence describes a benefit rather than a feature?',
              options: [
                'Cakes come in 6, 8 and 10 inch sizes',
                'Our oven is wood-fired',
                'You can order on your lunch break, without calling',
                'We use a new ordering system',
              ],
              answer: 2,
              explain: 'It describes what the customer gains, which is the definition of a benefit.',
            },
            {
              question: 'Who is a positioning statement mainly written for?',
              options: ['Customers, as an ad headline', 'The team, to guide all marketing decisions', 'Search engines'],
              answer: 1,
              explain: 'It is an internal tool; customers see the headlines and messages that come from it.',
            },
          ],
        },
      ],
    },
    // Module 4: Goals and measurement
    {
      lessons: [
        {
          title: 'SMART goals',
          minutes: 15,
          summary:
            'A goal you cannot measure is a wish. SMART goals make targets specific enough to plan for and check.',
          body: [
            {
              kind: 'p',
              text: 'You have a customer, a message and a shortlist of channels. Before you plan activities, decide what success looks like. Without a clear goal, every result can look like success, and you cannot tell what to keep doing.',
            },
            { kind: 'h', text: 'The SMART checklist' },
            {
              kind: 'table',
              head: ['Letter', 'Means', 'Question to ask'],
              rows: [
                ['S', 'Specific', 'What exactly will change, and for whom?'],
                ['M', 'Measurable', 'Which number tells us, and where do we read it?'],
                ['A', 'Achievable', 'Is this realistic with our time and budget?'],
                ['R', 'Relevant', 'Does it support what the business actually needs?'],
                ['T', 'Time-bound', 'By when?'],
              ],
            },
            { kind: 'h', text: 'From vague to SMART' },
            {
              kind: 'p',
              text: 'Here is a vague goal for Crumb Corner, rewritten step by step. The numbers are examples.',
            },
            {
              kind: 'list',
              ordered: true,
              items: [
                'Vague: "Get more cake orders."',
                'Specific: "Get more online birthday cake orders from local parents."',
                'Measurable: "...counted in the online order system."',
                'Achievable: last quarter there were 40, so aim for 55, not 400.',
                'Relevant: cakes have the best profit per order, so this matters.',
                'Time-bound: "...between April 1 and June 30."',
              ],
            },
            {
              kind: 'code',
              lang: 'text',
              caption: 'The finished goal',
              code: `Increase online birthday cake orders from 40 to 55
between April 1 and June 30, as counted in our
online order system.`,
            },
            { kind: 'h', text: 'Setting a realistic number' },
            {
              kind: 'p',
              text: 'The hardest letter is A. Start from a baseline: what happened in the same period before? If you have no data, spend the first month measuring before you set targets. Then think about what you will change and how much it could plausibly move the number. A new order form and a monthly email to parents might reasonably add a few orders a month. They will not multiply sales by ten.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Beware goals that are easy to measure but irrelevant, such as "get 1,000 followers". Followers do not pay rent. Tie marketing goals to something the business needs: orders, revenue, repeat customers or bookings.',
            },
            { kind: 'h', text: 'One goal, or a few' },
            {
              kind: 'p',
              text: 'A small business should have one main marketing goal per quarter, two at most. Every activity in your plan should connect to it. If an idea does not help the goal, it waits for another quarter.',
            },
            { kind: 'h', text: 'From goal to actions' },
            {
              kind: 'p',
              text: 'A goal on its own does nothing. Under each goal, list the few activities you believe will move it, and write down why. For the cake goal, Crumb Corner might choose:',
            },
            {
              kind: 'list',
              ordered: true,
              items: [
                'Publish price ranges and allergen information on the cake page, because customers keep calling to ask.',
                'Shorten the online order form from twelve fields to six.',
                'Send one email to subscribers four weeks before the busy holiday season.',
                'Ask every cake customer for a review a few days after pickup.',
              ],
            },
            {
              kind: 'p',
              text: 'Writing the reason next to each activity makes the review easier later. If the goal is missed, you can see which belief turned out to be wrong.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Write the goal where the whole team can see it, such as at the top of your plan or on the wall behind the counter. A goal nobody remembers cannot guide daily choices.',
            },
          ],
          takeaways: [
            'SMART stands for specific, measurable, achievable, relevant and time-bound.',
            'Start from a baseline so the target is realistic.',
            'Tie goals to business results, not vanity numbers.',
            'Keep to one or two main goals per quarter.',
          ],
          exercise: {
            title: 'Rewrite three goals',
            steps: [
              'Write three goals for your chosen business the way most people would say them.',
              'For each, find a baseline number, or note how you would get one.',
              'Rewrite each goal so it passes all five SMART letters.',
              'Choose the one most relevant to the business right now. That is your main goal.',
            ],
          },
          quiz: [
            {
              question: 'Which goal is SMART?',
              options: [
                'Become the most popular bakery in town',
                'Increase repeat customers from 120 to 150 per month by September 30, measured by the loyalty card system',
                'Post more on social media',
                'Grow the brand this year',
              ],
              answer: 1,
              explain: 'It is specific, has a number and a data source, is realistic, relevant and has a deadline.',
            },
            {
              question: 'What should you do if you have no baseline data?',
              options: [
                'Measure for a period first, then set the target',
                'Pick a large round number',
                "Copy a competitor's target",
              ],
              answer: 0,
              explain: 'Without a baseline you cannot tell whether a target is achievable.',
            },
          ],
        },
        {
          title: 'Leading and lagging metrics',
          minutes: 18,
          summary:
            'Some numbers tell you what already happened; others warn you early. Use both to track progress toward your goal.',
          body: [
            {
              kind: 'p',
              text: 'Your goal is a result, like "55 online cake orders this quarter". But you only learn whether you hit it at the end. To steer during the quarter, you need numbers that move earlier. That is the difference between **lagging** and **leading** metrics.',
            },
            { kind: 'h', text: 'Lagging metrics: the result' },
            {
              kind: 'p',
              text: 'A **lagging metric** measures an outcome after it happens: orders, revenue, repeat customers. It is the truth you care about, but it arrives late and is hard to influence directly.',
            },
            { kind: 'h', text: 'Leading metrics: the early signals' },
            {
              kind: 'p',
              text: "A **leading metric** measures something that tends to come before the result and that you can influence now. If it moves, the result is likely to follow. For Crumb Corner's cake goal, leading metrics might be:",
            },
            {
              kind: 'list',
              items: [
                'Visits to the cake page.',
                'Clicks on the "Order a cake" button.',
                'Started order forms (and how many are finished).',
                'Email subscribers who are parents, and how many open the cake email.',
              ],
            },
            { kind: 'h', text: 'Building a simple funnel' },
            {
              kind: 'p',
              text: 'Put leading and lagging metrics in order and you get a funnel. Each step shows how many people moved forward. Here is an example month with made-up numbers:',
            },
            {
              kind: 'table',
              head: ['Step', 'Count', 'Rate from previous step'],
              rows: [
                ['Cake page visits', '600', '-'],
                ['Clicked "Order a cake"', '90', '15%'],
                ['Started the order form', '60', '67%'],
                ['Finished the order', '15', '25%'],
              ],
            },
            {
              kind: 'p',
              text: 'The funnel shows where to work. In this example, plenty of people start the form, but only a quarter finish. That points to a problem in the form itself: too many fields, a confusing date picker, or a surprise at the price step. Fixing that may do more than doubling the ad budget.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'A **conversion rate** is the share of people who take a desired action. Here, 15 orders from 600 visits is a 2.5% conversion rate from visit to order. Track it over time rather than comparing it with numbers from other businesses, which may measure differently.',
            },
            { kind: 'h', text: 'Vanity metrics' },
            {
              kind: 'p',
              text: 'A **vanity metric** looks good but does not help you decide anything. Total page views, follower counts and likes can be vanity metrics if they are not connected to your goal. The test: if this number doubled, would you know what to do next, and would the business be better off? If not, do not put it on your dashboard.',
            },
            {
              kind: 'p',
              text: 'Free analytics courses on Google [Skillshop](https://skillshop.withgoogle.com/) show how to set up these measurements in practice.',
            },
            { kind: 'h', text: 'Where the numbers come from' },
            {
              kind: 'p',
              text: 'You do not need expensive tools to start. Most small businesses can collect these numbers from systems they already use:',
            },
            {
              kind: 'list',
              items: [
                '**Website analytics** for page visits and button clicks.',
                '**The order or booking system** for finished orders and revenue.',
                '**The email tool** for clicks from each email.',
                '**A simple tally** at the counter for questions like "How did you hear about us?"',
              ],
            },
            {
              kind: 'p',
              text: 'Write the numbers into one sheet once a week or once a month. A short, regular habit is more useful than a large report you build once and never update.',
            },
          ],
          takeaways: [
            'Lagging metrics measure the result; leading metrics give early warning.',
            'Pick leading metrics you can influence and that tend to come before the result.',
            'A funnel shows where people drop off and where to focus.',
            'Drop vanity metrics that do not inform a decision.',
          ],
          exercise: {
            title: 'Build your funnel',
            steps: [
              'Write your main SMART goal from the previous lesson. That is your lagging metric.',
              'List three to five steps people take before reaching it.',
              'For each step, name the metric and where you would read it (analytics, order system, email tool).',
              'If you have data, fill in a month of numbers and calculate the rate between each step.',
              'Circle the step with the biggest drop and write one idea to improve it.',
            ],
          },
          quiz: [
            {
              question: 'Which is a leading metric for the goal "more cake orders"?',
              options: [
                'Total revenue last year',
                'Number of finished orders',
                'Clicks on the "Order a cake" button',
                'Profit per cake',
              ],
              answer: 2,
              explain: 'Button clicks happen before orders and can be influenced now, so they give an early signal.',
            },
            {
              question: 'In a funnel, 200 people start a form and 40 finish it. What does this suggest?',
              options: [
                'The form itself may be causing people to drop off',
                'You need more followers',
                'The funnel is working perfectly',
              ],
              answer: 0,
              explain: 'Only one in five finishes after starting, so the form step is the most likely problem.',
            },
          ],
        },
        {
          title: 'Budget and a simple calendar',
          minutes: 22,
          summary:
            'A plan only works if it fits your money and your time. You will set a budget, build a 12-week calendar and pull everything into a one-page plan.',
          body: [
            {
              kind: 'p',
              text: 'This is the last lesson of the course, and it ties everything together. You will turn your goal, persona, positioning and channels into a plan that fits on one page. A short plan that gets used beats a long plan that sits in a folder.',
            },
            { kind: 'h', text: 'Two budgets: money and time' },
            {
              kind: 'p',
              text: 'Small businesses usually run out of time before they run out of money. Budget both. Start by asking how many hours a week someone can really spend on marketing, then how much money you can spend without hurting the business.',
            },
            {
              kind: 'p',
              text: 'A simple way to split the budget is by channel and purpose. Here is an example quarterly budget for Crumb Corner, with made-up numbers:',
            },
            {
              kind: 'table',
              head: ['Item', 'Money', 'Time per week', 'Supports'],
              rows: [
                ['Improve cake page and order form', '$0 (done in-house)', '3 hours for 2 weeks', 'Decision'],
                ['Business profile: photos, replies to reviews', '$0', '30 minutes', 'Awareness, consideration'],
                ['Thursday email to subscribers', '$15/month for an email tool', '1 hour', 'Retention'],
                ['Search ads for "birthday cake" locally', '$300 for the quarter', '30 minutes', 'Decision'],
                ['Instagram: 3 posts a week', '$0', '1.5 hours', 'Awareness'],
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Keep a small part of the budget, for example a tenth, for testing something new. If it works, it earns a bigger share next quarter. If not, you learned cheaply.',
            },
            { kind: 'h', text: 'A simple 12-week calendar' },
            {
              kind: 'p',
              text: 'A calendar turns the plan into weekly tasks and makes sure the timing matches your triggers. Start with fixed dates (holidays, school breaks, local events), then place your activities around them.',
            },
            {
              kind: 'table',
              head: ['Weeks', 'Focus', 'Main tasks'],
              rows: [
                [
                  '1-2',
                  'Fix the basics',
                  'Update hours everywhere, rewrite cake page, shorten order form, set up tracking',
                ],
                [
                  '3-4',
                  'Start owned channels',
                  'Welcome email, first two Thursday emails, list sign-up at the counter',
                ],
                ['5-8', 'Add paid reach', 'Launch search ads, weekly check of cost per order'],
                ['9-11', 'Seasonal push', 'Holiday cake email, posts with past cakes, reminder for pre-orders'],
                ['12', 'Review', 'Compare results to the goal, keep what worked, plan next quarter'],
              ],
            },
            { kind: 'h', text: 'The one-page plan' },
            {
              kind: 'code',
              lang: 'text',
              caption: 'One-page marketing plan template',
              code: `1. Goal (SMART):
2. Target customer (persona name and one line):
3. Positioning statement:
4. Key message for this quarter:
5. Channels and why (2-3 max):
6. Budget: money ____ / time ____ hours per week
7. Calendar: weeks 1-12, main task each fortnight
8. Metrics: lagging ____ ; leading ____ , ____
9. Review date and who is responsible:`,
            },
            {
              kind: 'p',
              text: 'Every line should connect to the one above it. The channels serve the target. The metrics measure the goal. The calendar fits the budget. If something in the plan does not connect, cut it.',
            },
            { kind: 'h', text: 'Review and adjust' },
            {
              kind: 'p',
              text: 'Put a 30-minute review in your diary every two weeks. Look at your leading metrics, decide one thing to change and write it down. At the end of the quarter, compare the lagging metric with the goal. Then go deeper in the area that matters most to you, for example with the free courses on [HubSpot Academy](https://academy.hubspot.com/) or Google [Skillshop](https://skillshop.withgoogle.com/), or with the next course in this path.',
            },
          ],
          takeaways: [
            'Budget both money and time; time usually runs out first.',
            'Keep a small share of budget for testing new ideas.',
            'A 12-week calendar puts the fixes first and aligns activity with triggers.',
            'Every line of the one-page plan should connect to the goal.',
            'Review leading metrics every two weeks and adjust.',
          ],
          exercise: {
            title: 'Module project: a one-page marketing plan',
            steps: [
              'Copy the one-page plan template into a document.',
              'Fill in lines 1 to 3 using your SMART goal, persona and positioning statement from earlier lessons.',
              'Choose two or three channels from your channel shortlist and write one sentence of reasoning for each.',
              'Write a realistic money and time budget, split by activity.',
              'Draft a 12-week calendar, starting with fixes to the basics.',
              'Name one lagging and two leading metrics, set a review date, and share the plan with someone for feedback.',
            ],
          },
          quiz: [
            {
              question: 'Why should the first weeks of the calendar focus on fixing the basics?',
              options: [
                'Because ads are not allowed in the first month',
                'Because more visitors will not help if the page, hours or order form are broken',
                'Because basics are the most expensive part',
              ],
              answer: 1,
              explain:
                'Traffic sent to a broken experience is wasted, so fixing the decision stage first makes every later activity work better.',
            },
            {
              question: 'What is a good use of a small testing budget?',
              options: [
                'Spending it all on the channel that already works',
                'Saving it until the end of the year',
                'Paying for more followers',
                'Trying a new idea cheaply and scaling it only if it works',
              ],
              answer: 3,
              explain: 'A testing budget lets you learn about new channels or messages without risking the main plan.',
            },
          ],
        },
      ],
    },
  ],
};

export default content;
