import type { CourseContent } from '../lesson-types.ts';

// Running example used across the course: you work as an office coordinator in a small company.
// Your week includes meeting notes, emails, a weekly status report, supplier quotes and a team
// spreadsheet. All names and numbers in the examples are made up for teaching.

const content: CourseContent = {
  slug: 'ai-for-everyday-work',
  modules: [
    // Module 1: What AI is
    {
      lessons: [
        {
          title: 'From rules to learning',
          minutes: 12,
          summary:
            'Older software followed rules people wrote by hand. Modern AI learns patterns from examples. Knowing the difference explains both its power and its mistakes.',
          body: [
            {
              kind: 'p',
              text: 'You have probably used AI for years without calling it that: spam filters, photo search, map routes, autocomplete on your phone. In this course we focus on **AI assistants**, the chat tools that write, summarize and answer questions. To use them well, it helps to know how they came to be, in plain terms and without math.',
            },
            { kind: 'h', text: 'The rules approach' },
            {
              kind: 'p',
              text: 'Traditional software follows instructions written by a programmer. Think of an email rule: "If the subject contains INVOICE, move it to the Finance folder." It is predictable and easy to check. It also breaks the moment reality does not match the rule. An invoice with the subject "Bill for March" slips through. To catch it, someone has to write another rule, then another.',
            },
            {
              kind: 'p',
              text: 'For many tasks, such as recognizing a face or understanding a sentence, nobody can write down all the rules. There are too many cases and exceptions.',
            },
            { kind: 'h', text: 'The learning approach' },
            {
              kind: 'p',
              text: '**Machine learning** flips this around. Instead of writing rules, you show a system many examples and let it adjust itself to find patterns. Show a spam filter thousands of emails labeled "spam" and "not spam", and it learns which features tend to go with spam, including ones no person thought to write down.',
            },
            {
              kind: 'table',
              head: ['', 'Rules-based', 'Learned from data'],
              rows: [
                ['Who decides how it works', 'A programmer, rule by rule', 'A training process, from examples'],
                ['Handles new cases', 'Only if a rule covers them', 'Often, if they resemble the examples'],
                ['Easy to explain why', 'Yes', 'Often hard'],
                ['Typical mistakes', 'Misses anything unforeseen', 'Confident errors on unusual cases'],
              ],
            },
            { kind: 'h', text: 'Why this matters for you' },
            {
              kind: 'p',
              text: 'An AI assistant is a learned system, so it inherits the strengths and weaknesses in the right-hand column. It can handle messy requests no rulebook could. It can also be **confidently wrong**, because it produces what fits the patterns it learned, not what it has checked to be true. It has no built-in sense of "I am not sure" unless it has learned to express one.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'A useful mental model: treat an AI assistant like a very well-read new colleague. Fast, helpful and broad, but new to your company, sometimes overconfident, and in need of a clear brief and a check of their work.',
            },
            {
              kind: 'p',
              text: 'If you want a deeper, still beginner-friendly introduction to these ideas, the free [Elements of AI](https://www.elementsofai.com/) course from the University of Helsinki covers them in more detail.',
            },
          ],
          takeaways: [
            'Rules-based software does exactly what it was told and misses the unforeseen.',
            'Machine learning finds patterns in examples instead of following hand-written rules.',
            'AI assistants are learned systems: flexible, but able to be confidently wrong.',
            'Think of an assistant as a well-read new colleague who needs a brief and a check.',
          ],
          exercise: {
            title: 'Spot rules and learning in your week',
            steps: [
              'List five tools you used this week (email, calendar, search, phone keyboard, and so on).',
              'For each, guess whether a feature you used is rules-based or learned (for example an email filter you set up versus spam detection).',
              'Write down one time a rules-based tool failed because a case was not covered.',
              'Write down one time a learned tool got something confidently wrong.',
            ],
          },
          quiz: [
            {
              question: 'What is the main difference between rules-based software and machine learning?',
              options: [
                'Machine learning only works on the internet',
                'Rules-based software is always faster',
                'Machine learning finds patterns from examples instead of following hand-written rules',
                'Rules-based software can handle any new situation',
              ],
              answer: 2,
              explain:
                'Learned systems adjust themselves from data; rules-based systems only do what a person explicitly wrote.',
            },
            {
              question: 'Why can a learned system be confidently wrong?',
              options: [
                'It produces what fits its learned patterns, which is not the same as checking facts',
                'It is designed to make mistakes on purpose',
                'It only makes mistakes when the internet is slow',
              ],
              answer: 0,
              explain:
                'Fitting patterns well does not guarantee the output is true, and the system may not signal uncertainty.',
            },
          ],
        },
        {
          title: 'How a language model writes',
          minutes: 15,
          summary:
            'A language model writes by predicting the next piece of text, again and again. That one idea explains why it sounds fluent, why it can be wrong and why your prompt matters so much.',
          body: [
            {
              kind: 'p',
              text: 'The engine inside an AI assistant is a **large language model**. You do not need to know the math to use one well, but a simple picture of how it writes will change how you prompt it and how much you trust it.',
            },
            { kind: 'h', text: 'Predicting the next piece' },
            {
              kind: 'p',
              text: 'During training, the model reads a huge amount of text and learns to predict what comes next. Given "Thank you for your", it learns that "email", "help" or "patience" are likely continuations and "giraffe" is not. Text is split into small pieces called **tokens**, which are often whole words or parts of words.',
            },
            {
              kind: 'p',
              text: 'When you send a message, the model reads everything in the conversation and predicts the next token, adds it, predicts the next, and so on, until the answer is done. Every answer is built one small step at a time from patterns, not looked up from a database of facts.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'After the first training stage, assistants are further trained to follow instructions and to be helpful and careful. That is why they answer questions instead of just continuing your sentence.',
            },
            { kind: 'h', text: 'What follows from this' },
            {
              kind: 'list',
              items: [
                '**Fluent is not the same as true.** The model is very good at producing text that sounds right. Sounding right and being right are different things.',
                '**Your words steer it.** Everything you write becomes the starting point for the prediction. A vague prompt gives the model little to go on, so it fills the gaps with the most generic likely answer.',
                '**Answers can vary.** There is some randomness in which likely token is picked, so asking the same question twice can give different wording, and sometimes different content.',
                '**It has a limited view.** The model sees only what is in the current conversation plus what it learned in training, unless the tool also gives it search, files or other sources.',
              ],
            },
            { kind: 'h', text: 'Knowledge has a cutoff' },
            {
              kind: 'p',
              text: 'A model learns from data collected up to a certain date. After that, it knows nothing new unless the app connects it to search or you paste the information in. Ask about last week’s company announcement and it cannot know, though it might still produce a plausible-sounding guess.',
            },
            { kind: 'h', text: 'The context window' },
            {
              kind: 'p',
              text: 'The model can only take in a certain amount of text at once, called its **context window**. Modern assistants can handle long documents, but in a very long conversation, early details may get less attention or drop out. For important tasks, start a fresh conversation and give the key information again.',
            },
            {
              kind: 'code',
              lang: 'text',
              caption: 'The same request, two ways',
              code: `Vague:
  Write an email about the meeting.

Specific:
  Write a short email to the five people on the facilities team.
  Tell them the Thursday 2 pm meeting moves to Friday 10 am in Room B.
  Keep it under 80 words, friendly, and ask them to reply only if
  they cannot make it.`,
            },
            {
              kind: 'p',
              text: 'The first prompt forces the model to guess who, when, why and how long. The second leaves almost nothing to guess. You will practice this in the next module.',
            },
          ],
          takeaways: [
            'A language model writes by predicting the next token, step by step.',
            'Fluent text is not proof of a correct answer.',
            'Your prompt is the starting point; vague in, generic out.',
            'Models have a knowledge cutoff and only see what is in the conversation or connected sources.',
            'Very long chats can lose early details; restart for important tasks.',
          ],
          exercise: {
            title: 'See prediction at work',
            steps: [
              'Open any AI assistant you are allowed to use.',
              'Ask the same open question twice in two new chats, such as "Give me a title for a team newsletter". Compare the answers.',
              'Ask it about a recent event in your company or town it cannot know. Note whether it admits it does not know or guesses.',
              'Rewrite a vague request from your real work into a specific one, and compare the two results.',
            ],
          },
          quiz: [
            {
              question: 'How does a language model produce an answer?',
              options: [
                'It looks up a stored answer in a database',
                'It predicts one token at a time based on the text so far',
                'It copies the best web page it can find',
                'A person reviews and writes each answer',
              ],
              answer: 1,
              explain: 'The model generates text step by step by predicting likely next tokens.',
            },
            {
              question:
                'You ask an assistant about news from yesterday and it gives a detailed answer. What should you assume?',
              options: [
                'It is correct, because it is detailed',
                'It may be guessing unless the tool used search or you gave it the information',
                'It always has today’s news built in',
              ],
              answer: 1,
              explain: 'Models have a training cutoff; without a connected source, recent details may be invented.',
            },
          ],
        },
        {
          title: 'Strengths and blind spots',
          minutes: 15,
          summary:
            'AI assistants are strong at language tasks and weak at exact facts, fresh information and precise math. Learn to match tasks to those strengths.',
          body: [
            {
              kind: 'p',
              text: 'Now that you know how a language model writes, you can predict where it will shine and where it will stumble. The goal of this lesson is a quick gut check you can run before handing any task to an AI assistant.',
            },
            { kind: 'h', text: 'Where assistants are strong' },
            {
              kind: 'list',
              items: [
                '**Rewriting and adjusting tone**: make this email warmer, shorter or more formal.',
                '**Summarizing text you provide**: pull the key points and action items from meeting notes.',
                '**Drafting from your bullet points**: turn notes into a first draft.',
                '**Brainstorming**: ten possible names, five angles for a presentation.',
                '**Explaining**: what does this clause mean, explain this term in plain words.',
                '**Restructuring**: turn a paragraph into a table, a list into a checklist.',
              ],
            },
            { kind: 'h', text: 'Where they stumble' },
            {
              kind: 'list',
              items: [
                '**Exact facts and citations**: names, dates, figures and sources can be invented. This is often called **hallucination**.',
                '**Recent or private information**: anything after the training cutoff or inside your company.',
                '**Precise calculation**: long arithmetic can go wrong unless the tool runs real code or a calculator.',
                '**Your context**: it does not know your boss, your customers or your unwritten rules unless you tell it.',
                '**Judgment calls with consequences**: legal, medical, financial or HR decisions.',
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'The most dangerous errors are the ones that look right. A made-up statistic in a well-written paragraph is easy to miss. Check anything that would be embarrassing or costly if wrong.',
            },
            { kind: 'h', text: 'A quick fit check' },
            {
              kind: 'p',
              text: 'Before using AI for a task, ask yourself three questions:',
            },
            {
              kind: 'list',
              ordered: true,
              items: [
                'Is it mainly about **language** (writing, rewriting, summarizing, structuring)? Good sign.',
                'Can I **easily check** the result? If yes, AI can save time even when it is sometimes wrong.',
                'Is the **cost of a mistake** low, or will I review it before anyone relies on it?',
              ],
            },
            { kind: 'h', text: 'Applying it to your week' },
            {
              kind: 'p',
              text: 'Here is how the fit check plays out for a typical office coordinator’s week:',
            },
            {
              kind: 'table',
              head: ['Task', 'Fit', 'Why'],
              rows: [
                ['Turn meeting notes into action items', 'Good', 'Language task, notes provided, easy to check'],
                ['Draft the weekly status email', 'Good', 'You supply the facts, AI shapes the text'],
                ['Compare three supplier quotes', 'Partial', 'Good for structuring; double-check every number'],
                [
                  'Find the legal rules for a new contract',
                  'Poor',
                  'Needs exact, current, local facts and expert review',
                ],
                ['Decide who to promote', 'Not suitable', 'A judgment about people that belongs to humans'],
              ],
            },
          ],
          takeaways: [
            'Assistants are strong at rewriting, summarizing, drafting, brainstorming and explaining.',
            'They are weak at exact facts, recent or private information and precise math.',
            'Errors that look right are the most dangerous.',
            'Good tasks are language-based, easy to check and low cost if wrong.',
          ],
          exercise: {
            title: 'List five tasks in your week AI could help with',
            steps: [
              'Write down everything you did last week, as a list of 15–20 tasks.',
              'Run the three-question fit check on each one.',
              'Pick the five tasks with the best fit.',
              'For each, write one sentence on how AI could help and one on how you would check the result.',
              'Keep this list: you will use these tasks in the next modules.',
            ],
          },
          quiz: [
            {
              question: 'Which task is the best fit for an AI assistant?',
              options: [
                'Finding the exact sales figure from last quarter without giving it any data',
                'Turning your own meeting notes into a list of action items',
                'Deciding which employee should be let go',
                'Confirming today’s exchange rate from memory',
              ],
              answer: 1,
              explain: 'It is a language task based on text you provide, and you can easily check the result.',
            },
            {
              question: 'What does "hallucination" mean for an AI assistant?',
              options: [
                'The assistant refuses to answer',
                'The assistant runs slowly',
                'The assistant produces false information that sounds plausible',
              ],
              answer: 2,
              explain:
                'Hallucinations are confident, fluent statements that are not true, such as invented sources or figures.',
            },
          ],
        },
      ],
    },
    // Module 2: Asking well
    {
      lessons: [
        {
          title: 'Context and role',
          minutes: 18,
          summary:
            'Most weak answers come from missing context. Learn to brief an assistant like a new colleague: who it is helping, what the situation is and what a good result looks like.',
          body: [
            {
              kind: 'p',
              text: 'If you gave a new colleague a sticky note that said "write the update", you would get something generic. If you sat down for two minutes and explained who it is for, what happened this week and what matters, you would get something useful. Prompting works the same way. Anthropic’s [Prompt engineering guide](https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/overview) puts it simply: be clear and direct, and give context.',
            },
            { kind: 'h', text: 'The four parts of a good brief' },
            {
              kind: 'table',
              head: ['Part', 'Question it answers', 'Example'],
              rows: [
                ['Task', 'What exactly should it do?', 'Write the weekly status email'],
                [
                  'Context',
                  'What is the situation and the audience?',
                  'For my manager; the office move slipped one week',
                ],
                ['Constraints', 'What are the limits?', 'Under 150 words, no blame, plain language'],
                ['Output', 'What should the result look like?', 'Subject line, then three short sections'],
              ],
            },
            { kind: 'h', text: 'Before and after' },
            {
              kind: 'code',
              lang: 'text',
              caption: 'Weak prompt',
              code: `Write a status update about the office move.`,
            },
            {
              kind: 'code',
              lang: 'text',
              caption: 'Strong prompt',
              code: `I'm an office coordinator. Write this week's status email to my manager
about our office move.

Context:
- The move was planned for March 14. It is now March 21.
- Reason: the furniture supplier delayed delivery by one week.
- Done this week: IT confirmed network setup; floor plan approved.
- Still open: parking passes for 12 people; I need a decision on
  whether to pay for weekend movers (quote attached below).

Constraints:
- Under 150 words. Calm, factual, no blame.
- My manager reads on their phone, so keep paragraphs short.

Output:
- A subject line, then three sections: Progress, Change of date,
  Decision needed.

Quote: Weekend movers, 2 days, $1,800.`,
            },
            {
              kind: 'p',
              text: 'The strong prompt is longer, but you would have to give these facts anyway. Putting them in up front saves several rounds of "no, that’s not what I meant".',
            },
            { kind: 'h', text: 'Giving the assistant a role' },
            {
              kind: 'p',
              text: 'You can tell the assistant who to be: "You are an experienced editor", "Act as a patient tutor", "Review this as a skeptical finance manager would". A role helps it pick the right vocabulary, level of detail and point of view. It works best combined with real context; a role alone ("You are a world-class marketer") on a vague task adds little.',
            },
            {
              kind: 'code',
              lang: 'text',
              code: `You are a careful finance manager reviewing a budget request.
Read the request below and list the three questions you would ask
before approving it. Be specific and polite.

[paste the request here]`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'If you are unsure what context matters, ask the assistant: "Before you write this, ask me up to five questions about anything you need to know." Then answer them.',
            },
            { kind: 'h', text: 'Separate instructions from material' },
            {
              kind: 'p',
              text: 'When you paste in notes, emails or documents, make clear where your instructions end and the material begins. Labels like "Notes:" or simple markers such as three dashes help the model tell them apart, especially when the material itself contains instructions or questions.',
            },
          ],
          takeaways: [
            'Brief the assistant like a new colleague who knows nothing about your situation.',
            'A good prompt covers task, context, constraints and output.',
            'A role helps most when combined with real context.',
            'Ask the assistant to ask you questions when you are unsure what it needs.',
            'Label pasted material so it is clearly separate from your instructions.',
          ],
          exercise: {
            title: 'Rewrite a real prompt with full context',
            steps: [
              'Pick one task from the five you listed in Module 1.',
              'Write the short prompt you would normally type.',
              'Rewrite it with all four parts: task, context, constraints, output.',
              'Add a role if it helps, and label any pasted material.',
              'Run both versions and note three differences in the results.',
            ],
          },
          quiz: [
            {
              question: 'Which is NOT one of the four parts of a good brief in this lesson?',
              options: ['Task', 'Context', 'A long list of compliments for the assistant', 'Output'],
              answer: 2,
              explain:
                'The four parts are task, context, constraints and output; compliments do not add useful information.',
            },
            {
              question: 'When does giving the assistant a role help most?',
              options: [
                'When combined with clear context about the task',
                'Only when the task is a poem',
                'When it replaces all other instructions',
              ],
              answer: 0,
              explain: 'A role shapes tone and viewpoint, but it still needs the facts of your situation.',
            },
          ],
        },
        {
          title: 'Examples and format',
          minutes: 18,
          summary:
            'Showing beats telling. One or two examples, and a clearly described output format, are the quickest way to get results that look exactly how you need them.',
          body: [
            {
              kind: 'p',
              text: 'Some things are hard to describe but easy to show: the tone of your team’s emails, the way you label tickets, the layout of a report. Giving the assistant an example is often faster and more reliable than a paragraph of description.',
            },
            { kind: 'h', text: 'Few-shot prompting' },
            {
              kind: 'p',
              text: 'Including a few examples of input and the output you want is called **few-shot prompting**. Suppose you sort incoming office requests into categories every day:',
            },
            {
              kind: 'code',
              lang: 'text',
              code: `Sort each request into one category: Facilities, IT, Supplies, or Other.
Answer with the category only.

Request: The light in meeting room B keeps flickering.
Category: Facilities

Request: My laptop won't connect to the printer.
Category: IT

Request: We're out of A4 paper on floor 2.
Category: Supplies

Request: The kitchen sink is leaking under the cabinet.
Category:`,
            },
            {
              kind: 'p',
              text: 'The examples teach the categories, the style of answer and the exact format, all at once. A few tips:',
            },
            {
              kind: 'list',
              items: [
                'Use examples that are **varied**, so the model learns the pattern rather than copying one example.',
                'Include a **tricky case** if there is one, such as a request that could fit two categories, with the answer you want.',
                'Make sure your examples are **correct**. The model will copy mistakes faithfully.',
              ],
            },
            { kind: 'h', text: 'Asking for a specific format' },
            {
              kind: 'p',
              text: 'If you need to paste the result somewhere, say exactly what shape it should have. Some common formats and how to ask:',
            },
            {
              kind: 'table',
              head: ['You need', 'Ask for'],
              rows: [
                ['Something to paste into a spreadsheet', 'A table with columns Name, Date, Amount; no extra text'],
                ['A quick read for your manager', 'Three bullet points, each under 15 words'],
                ['An email ready to send', 'Subject line, then body, no greeting placeholders'],
                ['A checklist', 'A numbered list of steps, each starting with a verb'],
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Say what to leave out as well as what to include: "No introduction, no closing summary, just the table." Assistants often add friendly extras you then have to delete.',
            },
            { kind: 'h', text: 'Putting it together' },
            {
              kind: 'code',
              lang: 'text',
              caption: 'Example prompt for turning meeting notes into action items',
              code: `Turn the meeting notes below into an action list.

Format: a table with columns Action | Owner | Due date.
- One row per action. Start each action with a verb.
- If no owner or date is mentioned, write "TBD". Do not guess.
- No text before or after the table.

Example row:
Book room for client visit | Priya | Apr 3

Notes:
---
[paste notes here]
---`,
            },
            {
              kind: 'p',
              text: 'Notice the line "Do not guess". Telling the assistant what to do when information is missing prevents it from filling gaps with plausible inventions.',
            },
          ],
          takeaways: [
            'Examples show tone, structure and format faster than description.',
            'Use varied, correct examples, including a tricky case.',
            'Describe the exact output format you need.',
            'Say what to leave out as well as what to include.',
            'Tell the assistant what to do when information is missing.',
          ],
          exercise: {
            title: 'Add examples and a format to your prompt',
            steps: [
              'Take the prompt you rewrote in the last lesson.',
              'Add one or two examples of good output from your real work (remove anything confidential).',
              'Specify the exact format and what to leave out.',
              'Add an instruction for missing information, such as "write TBD, do not guess".',
              'Run it on two different inputs and check whether the format holds both times.',
            ],
          },
          quiz: [
            {
              question: 'What is few-shot prompting?',
              options: [
                'Asking the same question several times',
                'Including a few examples of input and desired output in the prompt',
                'Using as few words as possible',
                'Limiting the assistant to a few sentences',
              ],
              answer: 1,
              explain: 'Examples in the prompt show the pattern you want the model to follow.',
            },
            {
              question: 'Why add "If no owner is mentioned, write TBD. Do not guess." to a prompt?',
              options: [
                'It makes the answer longer',
                'It is required by all AI tools',
                'It stops the assistant from inventing names to fill the gap',
              ],
              answer: 2,
              explain: 'Without that instruction the model may produce a plausible but invented owner.',
            },
          ],
        },
        {
          title: 'Iterating on a prompt',
          minutes: 20,
          summary:
            'Your first prompt is a draft. Learn to diagnose what went wrong, fix it in the conversation or in the prompt, and save the result as a reusable template.',
          body: [
            {
              kind: 'p',
              text: 'Even experienced users rarely get a perfect answer on the first try. The skill is not writing the perfect prompt; it is noticing what is off and fixing it quickly. Over time, the fixes add up to a prompt you can reuse every week.',
            },
            { kind: 'h', text: 'Diagnose before you retry' },
            {
              kind: 'p',
              text: 'When an answer disappoints, name the problem before you change anything. Most problems fall into a few groups, each with a typical fix:',
            },
            {
              kind: 'table',
              head: ['Problem', 'Likely cause', 'Fix'],
              rows: [
                ['Too generic', 'Missing context', 'Add facts, audience and purpose'],
                ['Wrong tone', 'No tone guidance or example', 'Describe tone or paste an example you like'],
                ['Wrong shape or length', 'Format not specified', 'State the exact format and length'],
                ['Invented details', 'Gaps the model filled', 'Provide the facts; say "do not guess"'],
                ['Misses the point', 'Task unclear or too big', 'State the goal; split into steps'],
              ],
            },
            { kind: 'h', text: 'Fix in the chat or fix the prompt?' },
            {
              kind: 'p',
              text: 'For a one-off task, follow-up messages work well: "Shorter, and drop the second paragraph." "Make it sound less formal." "You missed the parking passes; add them." For a task you do every week, go back and **edit the original prompt** instead, so next week’s first answer is already right. Then test it in a fresh chat to be sure it works without the follow-ups.',
            },
            { kind: 'h', text: 'Ask the assistant to help' },
            {
              kind: 'p',
              text: 'Assistants can help improve their own prompts. Two useful moves:',
            },
            {
              kind: 'code',
              lang: 'text',
              code: `1) After a good result:
   "Rewrite my original prompt so that it would have produced
    this final version on the first try. Keep it concise."

2) Before you start:
   "Here is my prompt. What is unclear or missing? List the
    questions a careful colleague would ask before starting."`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Do not change five things at once. If the result improves, you will not know which change helped; if it gets worse, you will not know which change hurt. Change one or two things per round.',
            },
            { kind: 'h', text: 'Build a reusable template' },
            {
              kind: 'p',
              text: 'Once a prompt works reliably, turn it into a template with placeholders for the parts that change. Keep it in a notes file or wherever your team keeps shared documents.',
            },
            {
              kind: 'code',
              lang: 'text',
              caption: 'A reusable weekly status email prompt',
              code: `You help an office coordinator write the weekly status email to their
manager. The manager reads on a phone and wants facts, not filler.

Write the email from the notes below.
- Subject: "Office status - week of [DATE]"
- Sections: Done, In progress, Decisions needed. Bullets, max 4 each.
- Under 150 words. Calm and factual. No blame.
- If a section has nothing, write "Nothing this week."
- Use only facts from the notes. Do not invent dates or numbers.

Notes:
---
[PASTE THIS WEEK'S NOTES]
---`,
            },
            {
              kind: 'p',
              text: 'For more techniques and worked examples, the free [Educational courses](https://github.com/anthropics/courses) from Anthropic include an interactive prompt engineering tutorial.',
            },
          ],
          takeaways: [
            'Treat your first prompt as a draft.',
            'Name the problem before you change the prompt.',
            'Use follow-ups for one-off tasks; edit the prompt for recurring ones.',
            'Change one or two things at a time.',
            'Save working prompts as templates with placeholders.',
          ],
          exercise: {
            title: 'Build a reusable prompt for one recurring task',
            steps: [
              'Pick a task you do at least every week or month.',
              'Start from your improved prompt from the last two lessons and run it on real (non-confidential) input.',
              'Diagnose any problems with the table above and fix them one or two at a time.',
              'Replace the parts that change each time with [PLACEHOLDERS].',
              'Test the template in a fresh chat on two different weeks of input, then save it.',
            ],
          },
          quiz: [
            {
              question: 'An answer keeps inventing dates that are not in your notes. What is the best fix?',
              options: [
                'Ask the same question again until it stops',
                'Say to use only facts from the notes and not to guess, and give the dates you know',
                'Ask for a longer answer',
                'Switch to a more formal tone',
              ],
              answer: 1,
              explain: 'Invented details come from gaps; filling them and forbidding guesses addresses the cause.',
            },
            {
              question: 'You do this task every week. Where should your fixes go?',
              options: [
                'Into the original prompt, which you then save as a template',
                'Only into follow-up messages in the chat',
                'Nowhere, you will remember them',
              ],
              answer: 0,
              explain: 'Editing the prompt makes next week’s first answer right without repeating the same follow-ups.',
            },
          ],
        },
      ],
    },
    // Module 3: Bigger tasks
    {
      lessons: [
        {
          title: 'Summaries and research',
          minutes: 20,
          summary:
            'Summaries are one of the most useful things an assistant can do, when you give it the source. Learn how to get faithful summaries and how to use AI safely for research.',
          body: [
            {
              kind: 'p',
              text: 'There are two very different ways to ask an assistant for information. You can give it a document and ask it to summarize, or you can ask it a question and rely on what it knows. The first is usually reliable. The second needs much more care.',
            },
            { kind: 'h', text: 'Summarizing material you provide' },
            {
              kind: 'p',
              text: 'When the source is in the conversation, the model works from it, and you can check the result against it. Still, a summary can drop something important or add an assumption. These prompt habits help:',
            },
            {
              kind: 'list',
              items: [
                '**Say who the summary is for** and what they need to decide.',
                '**Ask for specific things**: decisions, risks, numbers, open questions.',
                '**Ask it to quote** the key sentences it relies on, so you can find them in the source.',
                '**Ask it to flag** anything unclear or contradictory instead of smoothing it over.',
              ],
            },
            {
              kind: 'code',
              lang: 'text',
              caption: 'Summarizing three supplier quotes',
              code: `Below are three cleaning-service quotes for our office.
I need to recommend one to my manager.

1. Summarize each quote in 3 bullets: price, what's included, contract length.
2. List any differences in what is included (for example windows, supplies).
3. Quote the exact sentence for each price you mention.
4. Flag anything unclear, such as missing prices or vague terms.
Do not recommend a supplier yet.

Quote A:
---
[paste]
---
Quote B:
---
[paste]
---
Quote C:
---
[paste]
---`,
            },
            {
              kind: 'p',
              text: 'Asking it not to recommend yet keeps the summary neutral. You can ask for a recommendation in the next step, once you have checked the facts.',
            },
            { kind: 'h', text: 'Research questions' },
            {
              kind: 'p',
              text: 'When you ask a general question without giving a source, the answer comes from training data, or from web search if your tool has it. Use this mode to **get oriented**, not to get final facts:',
            },
            {
              kind: 'table',
              head: ['Good uses', 'Risky uses'],
              rows: [
                ['Explain a concept in plain words', 'Quote exact laws, prices or statistics'],
                ['List the questions to ask a supplier', 'Name specific studies or sources from memory'],
                ['Suggest what to search for', 'Give current company or product details'],
                ['Compare general pros and cons of approaches', 'Make a final decision for you'],
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Assistants without search can invent sources: real-looking titles, authors and links that do not exist. Even with search, check that the source actually says what the summary claims. Never cite a source you have not opened yourself.',
            },
            { kind: 'h', text: 'A research workflow' },
            {
              kind: 'list',
              ordered: true,
              items: [
                'Ask the assistant to explain the topic and list key terms and questions.',
                'Find real sources yourself (official sites, documents from your company, trusted publications), or use a search-enabled tool and open its links.',
                'Paste the relevant parts into the conversation and ask for a summary based only on them.',
                'Check the key claims against the sources before you use them.',
              ],
            },
          ],
          takeaways: [
            'Summaries of material you provide are much more reliable than answers from memory.',
            'Say who the summary is for and ask for specific items.',
            'Ask for quotes so you can verify key points.',
            'Use open questions to get oriented, not for final facts.',
            'Never cite a source you have not opened.',
          ],
          exercise: {
            title: 'Summarize real material for a real reader',
            steps: [
              'Pick a document from your work you are allowed to share with your AI tool (or a public report).',
              'Decide who the summary is for and what they need to decide.',
              'Write a summary prompt using the four habits in this lesson.',
              'Check three claims in the summary against the source.',
              'Note anything the summary missed or got wrong; this becomes input for your module report.',
            ],
          },
          quiz: [
            {
              question: 'Which request is most likely to give accurate information?',
              options: [
                'What did the latest study on remote work find?',
                'Summarize the attached policy document and quote the key sentences',
                'Give me five statistics about office productivity',
              ],
              answer: 1,
              explain: 'When the source is provided, the model works from it and you can verify the quotes.',
            },
            {
              question:
                'An assistant gives you a reference with a title, author and link. What should you do before using it?',
              options: [
                'Nothing, references are always checked by the tool',
                'Shorten it to save space',
                'Ask the assistant if it is sure',
                'Open the source and confirm it exists and says what was claimed',
              ],
              answer: 3,
              explain: 'Models can invent realistic references; only opening the source confirms it.',
            },
          ],
        },
        {
          title: 'Drafting and editing',
          minutes: 20,
          summary:
            'AI is a fast first-draft machine and a tireless editor. Learn a workflow where you supply the substance, AI shapes the words and you keep the final say.',
          body: [
            {
              kind: 'p',
              text: 'Writing is where many people first feel the benefit of AI assistants. The trick is to divide the work correctly. **You** bring the facts, the judgment and the voice. **The assistant** turns rough material into a structured draft and helps polish it. Skip your part, and you get bland, generic text with possible errors.',
            },
            { kind: 'h', text: 'Outline first, then draft' },
            {
              kind: 'p',
              text: 'For anything longer than an email, start with an outline. It is quicker to fix the structure than to rewrite a full draft. Suppose you are writing a short report recommending a cleaning supplier:',
            },
            {
              kind: 'code',
              lang: 'text',
              code: `Step 1:
  I need a one-page report for my manager recommending one of three
  cleaning suppliers. My notes are below. Propose an outline with
  section headings and one line on what goes in each. Do not write
  the report yet.

Step 2 (after you adjust the outline):
  Good. Now write the report following this outline. Use only the
  facts in my notes. Where a fact is missing, write [CHECK] instead
  of guessing. Plain language, under 400 words.`,
            },
            {
              kind: 'p',
              text: 'The `[CHECK]` markers are your to-do list. Search the draft for them before you share it.',
            },
            { kind: 'h', text: 'Editing your own writing' },
            {
              kind: 'p',
              text: 'Assistants are also good editors. Be specific about the kind of edit you want, because "improve this" invites the model to rewrite everything in its own style.',
            },
            {
              kind: 'table',
              head: ['Edit type', 'Example prompt'],
              rows: [
                ['Light proofread', 'Fix spelling and grammar only. Do not change wording or tone.'],
                ['Shorten', 'Cut this to about 120 words. Keep all dates and numbers.'],
                ['Clarity', 'Point out sentences that are hard to follow, and suggest a simpler version for each.'],
                ['Tone', 'Make this sound friendlier without being casual. It goes to a client.'],
                ['Critique', 'Act as my skeptical manager. What three questions would you ask after reading this?'],
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Ask for suggestions as a list rather than a rewritten text when you want to keep your own voice. You then choose which changes to accept.',
            },
            { kind: 'h', text: 'Keeping your voice' },
            {
              kind: 'p',
              text: 'AI drafts often share a recognizable style: lots of filler phrases, everything in threes, and enthusiastic openers. To keep text sounding like you, paste a short sample of your own writing and say "match this tone and sentence length". Then read the draft aloud. Anything you would never say, change.',
            },
            { kind: 'h', text: 'Your final responsibility' },
            {
              kind: 'p',
              text: 'When you send it, it is your text. Check every fact, name, date and number against your notes. Remove anything you cannot stand behind. Some workplaces and schools also ask you to disclose AI help; follow those rules.',
            },
          ],
          takeaways: [
            'You bring facts, judgment and voice; AI shapes and polishes.',
            'Outline first, then draft.',
            'Use markers like `[CHECK]` instead of letting AI guess missing facts.',
            'Ask for a specific kind of edit, not just "improve".',
            'You are responsible for everything you send.',
          ],
          exercise: {
            title: 'Draft a short report with AI',
            steps: [
              'Choose a topic from your work for a one-page report (or use the supplier comparison from the last lesson).',
              'Write your own bullet-point notes with all the facts.',
              'Ask for an outline, adjust it, then ask for a draft with `[CHECK]` markers.',
              'Run one specific edit, such as shorten or clarity.',
              'Resolve every `[CHECK]` and verify each fact yourself. Keep the draft for your module project.',
            ],
          },
          quiz: [
            {
              question: 'Why ask for an outline before a full draft?',
              options: [
                'Outlines are required by AI tools',
                'Fixing structure early is faster than rewriting a whole draft',
                'Drafts are always wrong',
              ],
              answer: 1,
              explain: 'Agreeing on structure first avoids reworking a long draft that went in the wrong direction.',
            },
            {
              question: 'You want spelling fixed but your wording kept. Which prompt fits best?',
              options: [
                'Improve this.',
                'Make this better and more professional.',
                'Rewrite this in a modern style.',
                'Fix spelling and grammar only. Do not change wording or tone.',
              ],
              answer: 3,
              explain: 'A specific instruction limits the edit; vague requests invite a full rewrite.',
            },
          ],
        },
        {
          title: 'Working with tables and data',
          minutes: 22,
          summary:
            'Assistants can clean, restructure and explain data, and help you write spreadsheet formulas. Learn where they help and how to check numbers they produce.',
          body: [
            {
              kind: 'p',
              text: 'Much office work happens in spreadsheets: expense lists, schedules, inventory, survey results. AI assistants can help in three main ways: **reshaping** messy data into a clean table, **explaining or writing formulas**, and **describing patterns** in data you provide. Each comes with its own checks.',
            },
            { kind: 'h', text: 'Reshaping messy data' },
            {
              kind: 'p',
              text: 'Copy-pasted text from emails or PDFs is often a mess. Assistants are good at turning it into rows and columns:',
            },
            {
              kind: 'code',
              lang: 'text',
              code: `Turn the text below into a table with columns:
Date | Item | Supplier | Amount (USD)
Use the date format MM/DD/YYYY. If something is missing, leave the cell
empty. Output only the table so I can paste it into a spreadsheet.

Text:
---
Mar 3 - printer toner from OfficeHub, $84.50
3/7 coffee beans (BeanCo) 42 dollars
Paper, 10 reams, OfficeHub, March 12th: $61
---`,
            },
            {
              kind: 'p',
              text: 'After pasting the result into your spreadsheet, check the row count against the source and spot-check a few values. Reshaping is usually accurate, but a skipped or merged row is easy to miss.',
            },
            { kind: 'h', text: 'Formulas: ask, then understand' },
            {
              kind: 'p',
              text: 'Describe what you want in plain words, with your column letters, and ask for both the formula and an explanation. For example: "In my sheet, column C has supplier names and column D has amounts. Give me a formula that totals the amounts for OfficeHub, and explain each part."',
            },
            {
              kind: 'code',
              lang: 'text',
              caption: 'The kind of answer to expect',
              code: `=SUMIF(C:C, "OfficeHub", D:D)

- C:C is the range to check (supplier names)
- "OfficeHub" is the value to match
- D:D is the range to add up when the match is true`,
            },
            {
              kind: 'p',
              text: 'Test every formula on a case you can calculate by hand. In the example above, OfficeHub appears twice: 84.50 + 61 = 145.50. If the formula returns anything else, something is off.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Tell the assistant which spreadsheet program you use. Most common functions work the same in the popular ones, but some differ.',
            },
            { kind: 'h', text: 'Analysis: let the spreadsheet do the math' },
            {
              kind: 'p',
              text: 'A language model predicting text is not a calculator. Asked to add up a long column in its head, it can produce a believable but wrong total. Some AI tools can run real code on files you upload, which is much more reliable for math, but you should still check results.',
            },
            {
              kind: 'list',
              items: [
                'Use the assistant to suggest **what to look at**: "What questions could this expense data answer?"',
                'Use your spreadsheet (or an AI tool that runs code) to **compute** totals, averages and changes.',
                'Use the assistant to help **describe** the results in words, after you have checked the numbers.',
                'Spot-check: recompute one or two key numbers yourself.',
              ],
            },
            {
              kind: 'table',
              head: ['Task', 'Who should do it'],
              rows: [
                ['Clean and restructure text into a table', 'AI, then you check row counts'],
                ['Write a formula', 'AI writes and explains; you test it'],
                ['Calculate a total of 200 rows', 'Your spreadsheet'],
                ['Write a paragraph explaining the trend', 'AI drafts from your checked numbers'],
              ],
            },
          ],
          takeaways: [
            'AI is good at reshaping messy text into tables.',
            'Ask for formulas with explanations, and test them on known cases.',
            'Do not trust mental math from a language model; let a spreadsheet or code compute.',
            'Spot-check row counts and key numbers.',
            'Use AI to describe results only after you have checked them.',
          ],
          exercise: {
            title: 'Finish your AI-assisted report with checked data',
            steps: [
              'Collect a small set of real or sample data related to your report (10–30 rows).',
              'Ask an assistant to reshape it into a clean table, then verify the row count.',
              'Ask for one formula you need, with an explanation, and test it on a hand-calculated case.',
              'Compute the key numbers in your spreadsheet and add them to the report draft from the last lesson.',
              'Write a short note at the end of the report listing what AI did and what you checked.',
            ],
          },
          quiz: [
            {
              question: 'An assistant tells you the total of a 150-row column you pasted. What should you do?',
              options: [
                'Trust it, AI is good at math',
                'Calculate the total in your spreadsheet and compare',
                'Ask it to round the number',
                'Ask it to make the total higher',
              ],
              answer: 1,
              explain:
                'Language models can make arithmetic mistakes; a spreadsheet gives an exact result to check against.',
            },
            {
              question: 'What does `=SUMIF(C:C, "OfficeHub", D:D)` do?',
              options: [
                'Adds the values in column D where column C equals OfficeHub',
                'Counts how many times OfficeHub appears in column C',
                'Adds all values in columns C and D',
              ],
              answer: 0,
              explain: 'SUMIF checks the first range for a match and sums the matching rows in the last range.',
            },
          ],
        },
      ],
    },
    // Module 4: Using it responsibly
    {
      lessons: [
        {
          title: 'Checking facts and sources',
          minutes: 18,
          summary:
            'Checking is the part of working with AI that makes it safe. Learn a quick, proportionate way to verify what an assistant tells you.',
          body: [
            {
              kind: 'p',
              text: 'You have seen throughout this course that assistants can be fluent and wrong at the same time. The answer is not to check everything with equal effort, which would erase the time savings. It is to check **in proportion to the risk** and to know where errors usually hide.',
            },
            { kind: 'h', text: 'Where errors hide' },
            {
              kind: 'list',
              items: [
                '**Specifics**: names, dates, numbers, prices, quotes, titles of documents.',
                '**References**: links, studies, laws, page numbers.',
                '**Recent events**: anything that may have changed since the model was trained.',
                '**Calculations**: totals, percentages, conversions.',
                '**Confident summaries** of documents you did not provide.',
              ],
            },
            {
              kind: 'p',
              text: 'General explanations and rewording of your own text are less risky. Specific claims that someone will rely on are where to focus.',
            },
            { kind: 'h', text: 'Check in proportion' },
            {
              kind: 'table',
              head: ['Risk', 'Example', 'Check'],
              rows: [
                ['Low', 'Brainstormed names for a team event', 'Read it; use your judgment'],
                ['Medium', 'Status email to your manager', 'Compare every fact with your notes'],
                [
                  'High',
                  'Numbers in a budget, advice sent to a client, anything legal or medical',
                  'Verify each claim against a primary source; get expert review where needed',
                ],
              ],
            },
            { kind: 'h', text: 'Practical checking techniques' },
            {
              kind: 'list',
              ordered: true,
              items: [
                '**Trace to the source.** For any key claim, find where it comes from: your document, an official website, a colleague who knows.',
                '**Ask for the basis.** "Which sentence in the document supports this?" If it cannot point to one, treat the claim as unsupported.',
                '**Open every link.** Confirm it exists and says what was claimed.',
                '**Recalculate key numbers** in a spreadsheet or calculator.',
                '**Ask a second way.** Rephrase the question in a new chat. If the answers disagree on a fact, that fact needs checking.',
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Asking "Are you sure?" is not verification. The model may apologize and change a correct answer, or confirm a wrong one. Only an outside source settles a fact.',
            },
            { kind: 'h', text: 'A checking prompt' },
            {
              kind: 'p',
              text: 'You can ask the assistant to help you see what needs checking, as long as you do the checking:',
            },
            {
              kind: 'code',
              lang: 'text',
              code: `Here is a draft I wrote with AI help. List every factual claim in it
(names, dates, numbers, references, statements about rules or policies)
as a numbered checklist. For each, say what kind of source could
confirm it. Do not judge whether the claims are true.

Draft:
---
[paste draft]
---`,
            },
          ],
          takeaways: [
            'Errors hide in specifics: names, numbers, dates, references and recent events.',
            'Match the effort of checking to the risk of being wrong.',
            'Trace key claims to a real source and open every link.',
            '"Are you sure?" is not verification; only an outside source is.',
          ],
          exercise: {
            title: 'Fact-check your AI-assisted report',
            steps: [
              'Take the report you drafted in Module 3.',
              'Use the checking prompt to list every factual claim.',
              'Rate each claim low, medium or high risk.',
              'Verify every medium and high risk claim against a source and fix anything wrong.',
              'Write one sentence on what you found: how many claims, how many needed fixing.',
            ],
          },
          quiz: [
            {
              question: 'Which part of an AI answer most needs checking?',
              options: [
                'A specific figure and the study it supposedly comes from',
                'A friendly opening sentence',
                'A rewording of your own paragraph that keeps the meaning',
              ],
              answer: 0,
              explain: 'Specific numbers and references are where invented details most often appear.',
            },
            {
              question: 'Why is asking "Are you sure?" not enough to verify a fact?',
              options: [
                'It is rude to the assistant',
                'The model can change a correct answer or confirm a wrong one; only a real source settles it',
                'The assistant always says yes',
                'It uses too many tokens',
              ],
              answer: 1,
              explain: 'The model’s reply to doubt is itself just more predicted text, not a check against reality.',
            },
          ],
        },
        {
          title: 'Privacy and confidential data',
          minutes: 18,
          summary:
            'What you paste into an AI tool leaves your hands. Learn what not to share, how to anonymize your input and which rules to look for at work.',
          body: [
            {
              kind: 'p',
              text: 'When you type or paste something into an AI tool, it is sent to the provider’s servers. Depending on the tool and its settings, it may be stored, reviewed for safety, or used to improve future models. Before you paste, ask: **would I be allowed to email this to an outside company?** If not, do not paste it into an AI tool your organization has not approved.',
            },
            { kind: 'h', text: 'Know your tool' },
            {
              kind: 'p',
              text: 'Consumer AI tools and business versions often have different terms. Business plans usually include agreements about how data is handled and whether it can be used for training. Your workplace may already have an approved tool and a policy. Find out:',
            },
            {
              kind: 'list',
              items: [
                'Which AI tools are **approved** for work, if any.',
                'What **kinds of data** are allowed in them.',
                'Whether your conversations are **used for training**, and whether you can turn that off.',
                'How long conversations are **kept**, and who can see them.',
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Terms and settings change. Read the current privacy policy and settings of the tool you use, and ask your IT or data protection contact when in doubt.',
            },
            { kind: 'h', text: 'What not to paste' },
            {
              kind: 'table',
              head: ['Type', 'Examples'],
              rows: [
                [
                  'Personal data about others',
                  'Names with health details, home addresses, ID numbers, performance reviews',
                ],
                ['Credentials and secrets', 'Passwords, access keys, security codes'],
                ['Confidential business information', 'Unannounced plans, contracts, pricing, customer lists'],
                ['Information under special rules', 'Medical, legal or financial records covered by regulation'],
              ],
            },
            { kind: 'h', text: 'Anonymize before you paste' },
            {
              kind: 'p',
              text: 'Often you can get the same help without the sensitive details. Replace names and identifying facts with placeholders, and keep a private key of what each placeholder means.',
            },
            {
              kind: 'code',
              lang: 'text',
              caption: 'Before and after anonymizing',
              code: `Before (do not paste):
  Maria Lopez in accounts has been off sick for two weeks with back
  surgery. Write a message to the team about covering the invoices.

After (safe to paste in most cases):
  A team member, [PERSON A], will be away for two weeks. Write a short
  message to their team of four asking for volunteers to cover
  invoice processing. Do not mention the reason for the absence.`,
            },
            {
              kind: 'p',
              text: 'Notice that the second version is not only safer but also a better message: the team does not need to know about anyone’s health. Privacy thinking often improves the result.',
            },
            { kind: 'h', text: 'Mind the output, too' },
            {
              kind: 'p',
              text: 'Privacy is not only about input. If an assistant drafts something about a real person, check that it does not include guesses or invented details about them. Do not use AI to dig up or combine personal information about individuals.',
            },
          ],
          takeaways: [
            'What you paste is sent to the provider and may be stored or reviewed.',
            'Use only tools your workplace approves, within its rules.',
            'Never paste passwords, personal data about others or confidential plans into unapproved tools.',
            'Anonymize with placeholders; the task usually still works.',
            'Check outputs about real people for invented details.',
          ],
          exercise: {
            title: 'Audit your AI use for privacy',
            steps: [
              'Find out whether your workplace or school has an AI policy and an approved tool. Write down the key rules.',
              'Open the settings of the AI tool you use and check whether chats are used for training and how long they are kept.',
              'Look back at the tasks you used in this course. Mark any input that contained personal or confidential data.',
              'Rewrite one of those inputs with placeholders and confirm the task still works.',
            ],
          },
          quiz: [
            {
              question: 'Which quick test helps decide whether to paste something into an AI tool?',
              options: [
                'Is it shorter than one page?',
                'Would I be allowed to send this to an outside company?',
                'Is it written in English?',
              ],
              answer: 1,
              explain: 'Pasting into an AI tool sends data to an outside provider, so the same rules apply.',
            },
            {
              question: 'What is the best way to get help with a message about an employee’s medical leave?',
              options: [
                'Paste the full details so the AI understands',
                'Ask the AI to find more information about the employee',
                'Only use AI after work hours',
                'Use a placeholder for the person and leave out the medical reason',
              ],
              answer: 3,
              explain: 'Anonymizing removes sensitive data while keeping what the assistant needs to help.',
            },
          ],
        },
        {
          title: 'When not to use AI',
          minutes: 15,
          summary:
            'Knowing when to leave AI out is part of using it well. Learn the situations where it adds risk instead of value, and write your own rules for AI at work.',
          body: [
            {
              kind: 'p',
              text: 'AI assistants save real time on the right tasks. On the wrong ones, they add risk, cost trust or simply take longer than doing it yourself. This last lesson helps you draw the line and turn everything from the course into a short set of personal rules.',
            },
            { kind: 'h', text: 'When to leave AI out' },
            {
              kind: 'list',
              items: [
                '**When you cannot check the result.** If you have no way to know whether the answer is right, you are trusting a guess.',
                '**When the stakes are high and the facts are specific.** Legal, medical, financial and safety decisions need qualified people and primary sources. AI can help you prepare questions, not give the final answer.',
                '**When it is about judging people.** Hiring, firing, grading and performance reviews need human judgment and accountability, and may be covered by rules on automated decisions.',
                '**When the data is not yours to share.** See the previous lesson.',
                '**When the personal touch is the point.** A condolence note, a sincere apology, a thank-you to a colleague. People can often tell, and it matters.',
                '**When it is faster to do it yourself.** A two-line reply does not need a prompt.',
                '**When you are trying to learn the skill.** If the goal is to learn, doing the work is how you learn it. Use AI as a tutor that explains, not as a replacement that does.',
              ],
            },
            { kind: 'h', text: 'Transparency' },
            {
              kind: 'p',
              text: 'Some organizations, schools and clients expect you to say when AI helped produce work. Even when nobody requires it, being open is a good default when it would matter to the reader. A simple line such as "Drafted with an AI assistant and checked by me" is often enough.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'A useful question: "If the person receiving this knew how it was made, would they mind?" If the answer is yes, change how you make it, or tell them.',
            },
            { kind: 'h', text: 'Writing your personal rules' },
            {
              kind: 'p',
              text: 'The best rules are short, specific to your work and easy to follow on a busy day. Here is an example from our office coordinator. Yours should reflect your job and your workplace’s policy.',
            },
            {
              kind: 'code',
              lang: 'text',
              caption: 'Example: personal rules for AI at work',
              code: `My rules for AI at work

1. Use only the approved company AI tool for work content.
2. Never paste: passwords, personal data about colleagues or customers,
   contracts, or unannounced plans. Use placeholders instead.
3. Good uses: meeting notes to action items, status email drafts,
   reshaping data into tables, editing my own writing.
4. Every fact, number and name is checked against my notes or a source
   before anything leaves my hands.
5. Numbers are calculated in a spreadsheet, not by the assistant.
6. No AI for decisions about people, or for legal or HR answers.
7. Personal messages are written by me.
8. If a reader would want to know AI helped, I tell them.
9. I review these rules every three months.`,
            },
            {
              kind: 'p',
              text: 'To keep learning, the free [Elements of AI](https://www.elementsofai.com/) course covers the wider social questions around AI, and Anthropic’s [Prompt engineering guide](https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/overview) goes deeper into prompting techniques.',
            },
          ],
          takeaways: [
            'Skip AI when you cannot check the result or the stakes need an expert.',
            'Decisions about people need human judgment.',
            'Personal messages and learning tasks are often better done yourself.',
            'Be open about AI help when the reader would care.',
            'Short, specific personal rules make good habits easy.',
          ],
          exercise: {
            title: 'Write your personal rules for AI at work',
            steps: [
              'Review your notes from every module: your five tasks, your prompt template, your report and your privacy audit.',
              'Write 6–10 rules covering: which tools, what never to paste, good uses, how you check, and when you do not use AI.',
              'Make sure each rule matches your workplace’s policy, if there is one.',
              'Share the rules with a colleague or friend and ask which one is unclear.',
              'Put a reminder in your calendar to review the rules in three months.',
            ],
          },
          quiz: [
            {
              question: 'Which task is the clearest case for NOT using AI?',
              options: [
                'Reformatting a list into a table',
                'Brainstorming titles for a newsletter',
                'Deciding which job applicant to reject',
                'Proofreading your own email',
              ],
              answer: 2,
              explain: 'Decisions about people need human judgment and accountability.',
            },
            {
              question: 'You are trying to learn to write formulas yourself. How should you use AI?',
              options: [
                'As a tutor that explains, while you do the work',
                'Let it write every formula so you never need to learn',
                'Avoid all help, including documentation',
              ],
              answer: 0,
              explain: 'When the goal is learning, doing the work yourself with explanations builds the skill.',
            },
          ],
        },
      ],
    },
  ],
};

export default content;
