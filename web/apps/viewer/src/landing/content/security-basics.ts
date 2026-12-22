import type { CourseContent } from '../lesson-types.ts';

const content: CourseContent = {
  slug: 'security-basics',
  modules: [
    {
      lessons: [
        {
          title: 'Passwords and managers',
          minutes: 20,
          summary:
            'Learn how attackers actually get passwords, what makes a password strong, and how a password manager lets you use a unique one everywhere.',
          body: [
            {
              kind: 'p',
              text: 'Most account takeovers do not involve clever hacking. They happen because a password was guessed, reused or handed over. The good news is that a few habits protect you against nearly all of it. In this lesson you will see how passwords are attacked, then set up the single most useful security tool most people can adopt: a password manager.',
            },
            { kind: 'h', text: 'How passwords get stolen' },
            {
              kind: 'table',
              head: ['Attack', 'How it works', 'What stops it'],
              rows: [
                [
                  'Credential stuffing',
                  'Email and password pairs leaked from one site are tried automatically on many other sites',
                  'A unique password for every site',
                ],
                [
                  'Guessing and spraying',
                  'Common passwords (seasons, names, "123456") are tried against many accounts',
                  'Long, random passwords; rate limits',
                ],
                [
                  'Offline cracking',
                  'After a breach, attackers test billions of guesses per second against stolen password hashes',
                  'Long random passwords; sites using slow hashes',
                ],
                [
                  'Phishing',
                  'A fake login page asks you to type your password',
                  'A password manager that autofills only on the real site; 2FA',
                ],
              ],
            },
            {
              kind: 'p',
              text: 'Notice that **reuse** is the big one. When any site you use is breached, every other account that shares that password is at risk. You cannot control how well other companies protect their databases, but you can make sure one leak only unlocks one account.',
            },
            { kind: 'h', text: 'What a strong password looks like' },
            {
              kind: 'p',
              text: 'Strength comes mostly from **length and randomness**, not from swapping letters for symbols. `P@ssw0rd!` looks complex but is one of the first guesses any cracking tool makes, because people make the same substitutions. A random 16 character string, or a passphrase of five or six random words such as `trumpet-maple-otter-gravel-sunny`, is far stronger and the passphrase is easier to type.',
            },
            {
              kind: 'list',
              items: [
                'Use at least 15 characters for anything important; longer is better.',
                'Generate passwords randomly. Humans are bad at being random.',
                'Never reuse a password, and never use a variation like `Summer2026!` then `Autumn2026!`.',
                'Do not change passwords on a fixed schedule for no reason. Change one when there is a sign it was exposed.',
              ],
            },
            { kind: 'h', text: 'Password managers' },
            {
              kind: 'p',
              text: 'Nobody can remember dozens of long random passwords. A **password manager** remembers them for you in an encrypted vault, which is unlocked by one strong master password (and ideally a second factor). It generates new passwords, fills them in, and syncs between your devices. Popular options include the managers built into your operating system or browser and dedicated apps; choose a well-known one that is actively maintained and offers end-to-end encryption.',
            },
            {
              kind: 'p',
              text: 'A manager also helps against phishing. It fills in a password only when the site address matches the one it was saved for. If you click a link to a look-alike domain and the manager offers nothing, treat that as a warning sign rather than copying the password by hand.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Your master password and your email account are the keys to everything else. Give both a long unique passphrase and turn on two-factor sign-in for them first.',
            },
            { kind: 'h', text: 'For developers: storing passwords' },
            {
              kind: 'p',
              text: 'If you build a login system, never store passwords in plain text or with a fast hash like SHA-256. Use a slow, salted password hashing function designed for the job: **Argon2id** is the current first choice, and **bcrypt** is a widely available alternative. You will see code for this in the Authentication and sessions lesson.',
            },
            {
              kind: 'p',
              text: 'For more on how sites should handle credentials, see the authentication topics in the [Web Security Academy](https://portswigger.net/web-security).',
            },
          ],
          takeaways: [
            'Password reuse is the main reason one breach turns into many.',
            'Length and randomness make a password strong, not symbol tricks.',
            'A password manager lets you use a unique random password everywhere.',
            'Protect your email and password manager with the strongest credentials you have.',
            'Sites should store passwords with Argon2id or bcrypt, never plain text.',
          ],
          exercise: {
            title: 'Set up a password manager',
            steps: [
              'Choose a reputable password manager and create a vault with a long passphrase you have never used before.',
              'Write the master passphrase on paper and store it somewhere safe at home until you have memorized it.',
              'List your ten most important accounts: email, bank, phone carrier, work, social, cloud storage.',
              'Change the password of your main email account to a new random one generated by the manager.',
              'Work through the rest of the list, replacing any reused password.',
            ],
          },
          quiz: [
            {
              question: 'Which password is strongest?',
              options: ['P@ssw0rd2026!', 'Tr0ub4dor&3', 'trumpet-maple-otter-gravel-sunny', 'Summer2026'],
              answer: 2,
              explain:
                'Five random words are long and unpredictable; the others follow patterns that cracking tools try early.',
            },
            {
              question: 'What does credential stuffing exploit?',
              options: [
                'Weak Wi-Fi encryption',
                'People reusing the same password on several sites',
                'Bugs in password managers',
              ],
              answer: 1,
              explain:
                'Leaked username and password pairs are replayed on other sites, which works only where passwords are reused.',
            },
          ],
        },
        {
          title: 'Two-factor sign-in',
          minutes: 20,
          summary:
            'Add a second factor to your accounts, understand why some methods are much stronger than others, and keep recovery codes safe.',
          body: [
            {
              kind: 'p',
              text: 'Even a perfect password can be stolen by a fake login page or a leaked database. **Two-factor sign-in** (2FA, or multi-factor, MFA) asks for a second proof that it is really you, so a stolen password alone is not enough. Turning it on for your important accounts is one of the highest-value security steps you can take.',
            },
            { kind: 'h', text: 'The three kinds of factor' },
            {
              kind: 'list',
              items: [
                '**Something you know**: a password or PIN.',
                '**Something you have**: your phone, a security key, an authenticator app.',
                '**Something you are**: a fingerprint or face, usually used to unlock a device rather than sent to a website.',
              ],
            },
            {
              kind: 'p',
              text: 'Real 2FA combines two **different** kinds. A password plus a security question is still two things you know, and security question answers are often easy to find online.',
            },
            { kind: 'h', text: 'Not all second factors are equal' },
            {
              kind: 'table',
              head: ['Method', 'How it works', 'Main weakness'],
              rows: [
                [
                  'SMS code',
                  'A code is texted to your number',
                  'SIM swap scams and phishing pages can capture the code',
                ],
                [
                  'Authenticator app (TOTP)',
                  'An app shows a 6-digit code that changes every 30 seconds',
                  'A phishing page can still ask you for the current code',
                ],
                ['Push approval', 'You tap Approve on your phone', 'Attackers may spam prompts hoping you tap Approve'],
                [
                  'Passkey or security key',
                  'Your device proves who you are with a key tied to the real site',
                  'You need a backup method if you lose the device',
                ],
              ],
            },
            {
              kind: 'p',
              text: 'Any second factor is much better than none, so start with whatever a site offers. Where you can, prefer an authenticator app over SMS, and a **passkey** or hardware **security key** over both.',
            },
            {
              kind: 'p',
              text: 'Passkeys and security keys are built on the WebAuthn standard and are **phishing-resistant**. The browser only lets the key answer the real domain it was registered for. A look-alike site simply gets nothing to steal, no matter how convincing it looks. Codes from SMS or an app, by contrast, are something you can be tricked into typing on the wrong page.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'If you get a 2FA prompt or code you did not ask for, someone probably has your password. Do not approve it. Deny it, then change that password right away.',
            },
            { kind: 'h', text: 'Recovery codes and backups' },
            {
              kind: 'p',
              text: 'When you turn on 2FA, most sites show a set of one-time **recovery codes**. These are your way back in if you lose your phone. Store them in your password manager or print them and keep them somewhere safe. Also consider registering two factors, such as two security keys, or an authenticator app plus a passkey.',
            },
            {
              kind: 'p',
              text: 'Authenticator apps that sync codes across devices make it easier to switch phones. If yours does not, move your accounts to the new phone before you reset the old one.',
            },
            { kind: 'h', text: 'For developers: how TOTP works' },
            {
              kind: 'p',
              text: 'Time-based one-time passwords (TOTP) are simple. During setup the server generates a random secret and shows it as a QR code. The app and the server both compute an HMAC of the current 30-second time step with that secret and turn it into six digits. The server stores the secret (encrypted, ideally), accepts a code for the current step and perhaps one step either side to allow for clock drift, and should reject a code that was already used.',
            },
            {
              kind: 'code',
              lang: 'text',
              code: `code = Truncate( HMAC-SHA1(secret, floor(unix_time / 30)) ) mod 10^6`,
            },
            {
              kind: 'p',
              text: "Rate-limit code attempts, as there are only a million possible codes. And if you build login yourself, consider supporting passkeys, which are phishing-resistant. MDN's [Web security](https://developer.mozilla.org/en-US/docs/Web/Security) section links to the Web Authentication API documentation.",
            },
          ],
          takeaways: [
            '2FA means a stolen password alone is not enough to get in.',
            'Use two different kinds of factor, not two things you know.',
            'Passkeys and security keys resist phishing; codes can be phished.',
            'Never approve a prompt you did not start.',
            'Save recovery codes somewhere safe and add a backup factor.',
          ],
          exercise: {
            title: 'Turn on 2FA for your key accounts',
            steps: [
              'Install an authenticator app, or set up a passkey if your devices support it.',
              'Turn on 2FA for your main email account first, then your password manager.',
              'Save the recovery codes in your password manager or on paper in a safe place.',
              'Enable 2FA on your bank, cloud storage and code hosting accounts.',
              'Where an account only offers SMS, enable it anyway and note it as a candidate for an upgrade later.',
            ],
          },
          quiz: [
            {
              question: 'Why are passkeys considered phishing-resistant?',
              options: [
                'They are longer than passwords',
                'The browser only uses them on the real site they were created for',
                'They change every 30 seconds',
                'They are stored on the server',
              ],
              answer: 1,
              explain: 'A passkey is bound to its origin, so a look-alike domain cannot get a valid response.',
            },
            {
              question: 'You get a login approval prompt you did not trigger. What should you do?',
              options: ['Approve it to stop the notifications', 'Ignore it', 'Deny it and change your password'],
              answer: 2,
              explain: 'An unexpected prompt means someone likely has your password; deny it and replace the password.',
            },
          ],
        },
        {
          title: 'Phishing',
          minutes: 20,
          summary:
            'Recognize phishing and other social engineering by the pressure they put on you, and build simple habits that defeat even convincing messages.',
          body: [
            {
              kind: 'p',
              text: '**Phishing** is a message that pretends to be from someone you trust to make you click a link, open an attachment, type a password or send money. It targets people instead of computers, which makes it work against even well-protected systems. It arrives by email, text message (sometimes called smishing), phone calls, chat apps and social networks.',
            },
            { kind: 'h', text: 'The tricks behind every phish' },
            {
              kind: 'p',
              text: 'The details change all the time, but the psychology does not. Phishing tries to make you act before you think:',
            },
            {
              kind: 'list',
              items: [
                '**Urgency**: "Your account will be closed in 24 hours."',
                '**Authority**: a message that appears to come from your boss, the bank, the tax office or IT support.',
                '**Fear or reward**: a failed payment, a security alert, a prize, a refund.',
                '**Unusual requests**: buy gift cards, change bank details for an invoice, share a code, install a remote support tool.',
                "**Familiarity**: a real colleague's name, a real recent order, the company logo.",
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'The strongest signal is not a spelling mistake; modern phishing is often well written. It is the **request**: anything that asks for credentials, codes, money or urgency deserves a pause.',
            },
            { kind: 'h', text: 'Reading links and senders' },
            {
              kind: 'p',
              text: 'The visible text of a link can say anything. Hover over it on a computer, or long-press on a phone, to see the real destination. Then read the domain from right to left: the part just before the first single slash is what matters.',
            },
            {
              kind: 'table',
              head: ['Address', 'Who really owns it'],
              rows: [
                ['`https://accounts.example.com/login`', 'example.com'],
                ['`https://example.com.account-check.net/login`', 'account-check.net'],
                ['`https://examp1e.com/login`', 'examp1e.com (the digit 1, not the letter l)'],
                ['`https://example-support.help/reset`', 'example-support.help'],
              ],
            },
            {
              kind: 'p',
              text: 'A padlock in the address bar only means the connection is encrypted. Phishing sites have valid HTTPS certificates too. Sender names in email are also easy to fake, and a message can come from a real but compromised account.',
            },
            { kind: 'h', text: 'Habits that beat phishing' },
            {
              kind: 'list',
              ordered: true,
              items: [
                'Do not sign in from links in messages. Open the app or type the address yourself, or use a bookmark.',
                'Verify unusual requests through a **different channel**: call the person on a number you already have, not one in the message.',
                'Let your password manager be a guard: if it does not offer to fill in, the site is probably not the real one.',
                'Never share one-time codes. Real support staff will not ask for them.',
                'Use phishing-resistant sign-in (passkeys, security keys) where possible.',
                "Report suspicious messages using your email provider's report button or your company's process, then delete them.",
              ],
            },
            { kind: 'h', text: 'If you clicked' },
            {
              kind: 'p',
              text: "Everyone can be fooled once; what matters is acting quickly. If you entered a password, change it right away on the real site, and anywhere else you used it. If you entered a 2FA code, also sign out other sessions from the account's security page. If you opened an attachment or installed something, disconnect from the network and tell your IT or security contact. If money is involved, call your bank immediately. Reporting fast is never embarrassing; it is what limits the damage.",
            },
            {
              kind: 'p',
              text: 'For organizations, the defense is layered: email filtering, phishing-resistant MFA, least-privilege accounts, and a culture where people feel safe reporting mistakes. A clear process for approving payments and bank detail changes stops many invoice scams regardless of how good the email looks.',
            },
          ],
          takeaways: [
            'Phishing works by creating urgency, authority, fear or reward.',
            'Judge a message by what it asks you to do, not by how polished it looks.',
            'Check the real domain of a link; HTTPS does not mean safe.',
            'Verify unusual requests through a separate channel you already trust.',
            'If you fall for one, change passwords and report it right away.',
          ],
          exercise: {
            title: 'Module project: secure your own accounts',
            steps: [
              'Look through your inbox and spam folder for three suspicious messages and list the pressure tactic each one uses.',
              'For each link in them, hover to read the real domain without clicking, and write down who owns it.',
              'Confirm every important account now has a unique password from your manager and 2FA turned on.',
              'Review the active sessions and connected apps of your email account and remove anything you do not recognize.',
              'Write a short personal plan: what you will do in the first 15 minutes if you ever enter a password on a phishing page.',
            ],
          },
          quiz: [
            {
              question: 'Who controls `https://example.com.account-check.net/login`?',
              options: ['example.com', 'account-check.net', 'Both together', 'Whoever runs the HTTPS certificate'],
              answer: 1,
              explain:
                'The registered domain is the part just before the path: account-check.net. example.com is only a subdomain label here.',
            },
            {
              question:
                'Your manager texts you from a new number asking you to buy gift cards urgently. Best response?',
              options: [
                'Call your manager on the number you already have to check',
                'Reply to the text asking if it is really them',
                'Buy them quickly, since it is urgent',
              ],
              answer: 0,
              explain: 'Verify through a separate trusted channel; replying to the same channel reaches the scammer.',
            },
          ],
        },
      ],
    },
    {
      lessons: [
        {
          title: 'The OWASP Top 10',
          minutes: 20,
          summary:
            'Get a plain-words tour of the most important web application risks, as collected by OWASP, and learn how to use the list without treating it as a checklist.',
          body: [
            {
              kind: 'p',
              text: '**OWASP** (the Open Worldwide Application Security Project) is a nonprofit community that publishes free security guides and tools. Its best known document is the [OWASP Top 10](https://owasp.org/www-project-top-ten/): a short list of the most critical risk categories for web applications, updated every few years from real-world data and community input. It is a shared vocabulary for developers, testers and managers.',
            },
            { kind: 'h', text: 'The categories in plain words' },
            {
              kind: 'p',
              text: 'The exact names and order change between editions, so check the official page for the current one. The ideas below have appeared in recent editions and cover most real problems you will meet:',
            },
            {
              kind: 'table',
              head: ['Category', 'In plain words', 'Typical example'],
              rows: [
                [
                  'Broken access control',
                  'Users can do or see things they should not',
                  "Changing `/invoices/1001` to `/invoices/1002` shows someone else's invoice",
                ],
                [
                  'Cryptographic failures',
                  'Sensitive data is not protected properly in transit or at rest',
                  'Passwords stored with a fast hash, or data sent over plain HTTP',
                ],
                [
                  'Injection',
                  'Untrusted input is treated as code or commands',
                  'SQL injection, command injection, cross-site scripting',
                ],
                [
                  'Insecure design',
                  'The flaw is in the plan, not a coding slip',
                  'Password reset that relies on easily guessed questions',
                ],
                [
                  'Security misconfiguration',
                  'Unsafe defaults or settings left on',
                  'Debug pages in production, default admin passwords, open storage buckets',
                ],
                [
                  'Vulnerable and outdated components',
                  'Libraries, frameworks or servers with known holes',
                  'An old version of a package with a published vulnerability',
                ],
                [
                  'Identification and authentication failures',
                  'Weak login, session or recovery logic',
                  'No rate limit on login, sessions that never expire',
                ],
                [
                  'Software and data integrity failures',
                  'Trusting code or data without checking it',
                  'Unverified updates, a compromised build pipeline or dependency',
                ],
                [
                  'Security logging and monitoring failures',
                  'Attacks happen and nobody notices',
                  'No logs of failed logins, no alerts',
                ],
                [
                  'Server-side request forgery (SSRF)',
                  'The server is tricked into fetching a URL the attacker chooses',
                  'An "import from URL" feature that can reach internal services',
                ],
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Do not memorize rank numbers. Being able to explain each category and give one example of it is what matters in interviews and code reviews.',
            },
            { kind: 'h', text: 'Patterns behind the list' },
            {
              kind: 'p',
              text: 'Look closely and a few root causes appear again and again:',
            },
            {
              kind: 'list',
              items: [
                '**Trusting input**: anything from the browser, including hidden fields, cookies, headers and IDs in URLs, can be changed by the user.',
                '**Mixing data and code**: building SQL, HTML or shell commands by gluing strings together.',
                '**Missing checks on the server**: hiding a button in the UI is not access control.',
                '**Unsafe defaults and old software**: what you did not configure or update is often the weak point.',
                '**No visibility**: without logs and alerts, a small incident becomes a big one.',
              ],
            },
            { kind: 'h', text: 'How to use it well' },
            {
              kind: 'p',
              text: 'The Top 10 is an awareness document, not a complete standard. A project that "covers the Top 10" can still have serious bugs. Use it to:',
            },
            {
              kind: 'list',
              items: [
                'Teach your team a common language for risks.',
                'Prioritize: start code reviews by asking about access control, injection and authentication.',
                'Pick training: the [Web Security Academy](https://portswigger.net/web-security) has free labs for most categories.',
                'Graduate to deeper OWASP resources, such as the Application Security Verification Standard and the Cheat Sheet Series, when you need detailed requirements.',
              ],
            },
            {
              kind: 'p',
              text: "In the next two lessons you will go deep on the two classic injection bugs, SQL injection and cross-site scripting, and solve hands-on labs. Only ever practice on systems you own or on sites built for practice, such as the Web Security Academy labs. Testing other people's sites without permission is illegal in many countries, even if you mean well.",
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Create a free Web Security Academy account now. You will need it for the labs in this module.',
            },
          ],
          takeaways: [
            'The OWASP Top 10 lists the most critical categories of web application risk.',
            'Names and order change between editions; understand the ideas, not the numbers.',
            'Most categories come from trusting input, mixing data with code, or missing server checks.',
            'It is an awareness tool, not a full security standard.',
            'Practice only on your own systems or dedicated lab sites.',
          ],
          exercise: {
            title: 'Map the Top 10 to an app you know',
            steps: [
              "Open the [OWASP Top 10](https://owasp.org/www-project-top-ten/) page and find the current edition's list.",
              'Pick a web app you use or have built, such as a to-do app or online shop.',
              'For five categories, write one sentence describing how that category could show up in that app.',
              'Mark which of the five you think is most likely and explain why in two sentences.',
              'Create a free account on the Web Security Academy for the next lessons.',
            ],
          },
          quiz: [
            {
              question:
                "A user changes an order ID in the URL and sees another customer's order. Which category is this?",
              options: ['Injection', 'Broken access control', 'Cryptographic failures', 'Security misconfiguration'],
              answer: 1,
              explain:
                'The server did not check that the order belongs to the logged-in user, which is an access control failure.',
            },
            {
              question: 'What is the best way to use the OWASP Top 10?',
              options: [
                'As a complete checklist that proves an app is secure',
                'As a ranking to memorize by number',
                'As shared awareness and a starting point for priorities',
              ],
              answer: 2,
              explain: 'It is an awareness document; complete requirements live in deeper standards like ASVS.',
            },
          ],
        },
        {
          title: 'Injection',
          minutes: 30,
          summary:
            'See how SQL injection turns user input into database commands, and fix it for good with parameterized queries.',
          body: [
            {
              kind: 'p',
              text: '**Injection** happens when untrusted input is mixed into something that gets interpreted, such as a SQL query, a shell command or an LDAP filter, and the input changes the meaning of that command. SQL injection is the classic example and still a real problem, so it is the one you will study in detail. The lesson you learn applies to every kind of injection: **keep data and code separate**.',
            },
            { kind: 'h', text: 'The vulnerable pattern' },
            {
              kind: 'p',
              text: 'Imagine a product search that builds its query by gluing strings together:',
            },
            {
              kind: 'code',
              lang: 'js',
              caption: 'Vulnerable: never do this',
              code: `app.get('/products', async (req, res) => {
  const category = req.query.category;
  const sql = "SELECT name, price FROM products WHERE category = '" + category + "' AND released = 1";
  const rows = await db.query(sql);
  res.json(rows);
});`,
            },
            {
              kind: 'p',
              text: "With `?category=Gifts` the query is what you expect. But the user controls `category`. If they send `Gifts' OR 1=1 --`, the database receives:",
            },
            {
              kind: 'code',
              lang: 'sql',
              code: `SELECT name, price FROM products WHERE category = 'Gifts' OR 1=1 --' AND released = 1`,
            },
            {
              kind: 'p',
              text: 'The quote closes the string early, `OR 1=1` makes the condition always true, and `--` turns the rest into a comment. Now unreleased products are shown. With other inputs an attacker might read other tables, log in without a password, or change data. The database cannot tell which part of the text was meant as data, because it all arrived as one string of SQL.',
            },
            { kind: 'h', text: 'The fix: parameterized queries' },
            {
              kind: 'p',
              text: 'A **parameterized query** (also called a prepared statement) sends the SQL and the values separately. The SQL has placeholders; the database driver passes the values as data that can never become part of the command.',
            },
            {
              kind: 'code',
              lang: 'js',
              caption: 'Fixed (node-postgres style placeholders)',
              code: `app.get('/products', async (req, res) => {
  const category = String(req.query.category ?? '');
  const { rows } = await db.query(
    'SELECT name, price FROM products WHERE category = $1 AND released = 1',
    [category],
  );
  res.json(rows);
});`,
            },
            {
              kind: 'p',
              text: 'Now the input `Gifts\' OR 1=1 --` is simply a category name that matches nothing. Placeholders differ by library: `$1` in PostgreSQL drivers, `?` in many MySQL and SQLite drivers, `:name` in others. ORMs and query builders use parameters for you, as long as you use their normal methods and not their "raw SQL" escape hatches with string concatenation.',
            },
            {
              kind: 'list',
              items: [
                'Parameters work for **values**. Table and column names cannot be parameters; if users choose a sort column, map their choice to an **allowlist** of known names in code.',
                'Do not try to fix injection by removing quotes or "escaping" by hand. It is easy to miss a case.',
                "Give the app's database user only the permissions it needs, so a bug cannot drop tables or read other databases.",
                'Show generic error messages to users; detailed SQL errors help attackers.',
              ],
            },
            { kind: 'h', text: 'Other kinds of injection' },
            {
              kind: 'p',
              text: 'The same mistake appears anywhere strings are interpreted. Command injection happens when input goes into a shell:',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `// Vulnerable: the shell interprets ; | $( ) and more
exec('convert ' + req.query.file + ' out.png');

// Safer: no shell, arguments passed as an array
execFile('convert', [req.query.file, 'out.png']);
// and still validate that file is an expected name`,
            },
            {
              kind: 'p',
              text: 'Cross-site scripting, the topic of the next lesson, is injection into HTML and JavaScript. Template injection, LDAP injection and NoSQL injection follow the same pattern and have the same cure: an API that keeps data separate from code, plus input validation as an extra layer.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Lab time: the SQL injection section of the [Web Security Academy](https://portswigger.net/web-security) starts with an apprentice-level lab about retrieving hidden data with a WHERE clause, almost exactly the example above.',
            },
          ],
          takeaways: [
            'Injection happens when input changes the meaning of a command.',
            'String-building SQL with user input is the root cause of SQL injection.',
            'Parameterized queries keep values separate from SQL and fix it reliably.',
            'Use allowlists for identifiers like column names, and least-privilege database users.',
            'Avoid the shell; pass command arguments as an array.',
          ],
          exercise: {
            title: 'Exploit and fix SQL injection in a lab',
            steps: [
              'Open the SQL injection topic in the Web Security Academy and read the introduction.',
              'Solve the apprentice lab about retrieving hidden data with a WHERE clause.',
              'Solve the apprentice lab about bypassing a login with SQL injection.',
              'For each lab, write the vulnerable query you think the server runs, and the parameterized version that would fix it.',
              'Search a project of your own for SQL built with `+` or template strings and rewrite any you find with parameters.',
            ],
          },
          quiz: [
            {
              question: 'Why do parameterized queries prevent SQL injection?',
              options: [
                'They remove all quotes from input',
                'They encrypt the query',
                'The values are sent separately and never parsed as SQL',
                'They only allow numbers',
              ],
              answer: 2,
              explain:
                'The database receives the SQL structure and the data separately, so data cannot change the structure.',
            },
            {
              question: 'Users can choose a sort column. What is the safe approach?',
              options: [
                'Use a placeholder for the column name',
                'Map their choice to an allowlist of known column names',
                'Escape quotes in their input',
              ],
              answer: 1,
              explain:
                'Identifiers cannot be parameters, so only accept values from a fixed list defined in your code.',
            },
          ],
        },
        {
          title: 'Cross-site scripting',
          minutes: 30,
          summary:
            "Understand how cross-site scripting lets an attacker run JavaScript in other users' browsers, and prevent it with output encoding, safe APIs and a Content Security Policy.",
          body: [
            {
              kind: 'p',
              text: "**Cross-site scripting** (XSS) is injection into a web page. If an app puts untrusted input into HTML without encoding it, an attacker can make the page run their JavaScript in another user's browser. That script runs with the site's full trust: it can read what the user sees, act as the user, or show a fake login form.",
            },
            { kind: 'h', text: 'Three flavors of XSS' },
            {
              kind: 'table',
              head: ['Type', 'Where the payload lives', 'Example'],
              rows: [
                [
                  'Reflected',
                  'In the request, echoed straight back',
                  'A search page that prints "Results for ..." from the URL',
                ],
                [
                  'Stored',
                  'Saved on the server, shown to others later',
                  'A comment or profile name containing a script',
                ],
                [
                  'DOM-based',
                  'Handled entirely by front-end JavaScript',
                  'Code that writes `location.hash` into `innerHTML`',
                ],
              ],
            },
            { kind: 'h', text: 'The vulnerable pattern and the fix' },
            {
              kind: 'p',
              text: 'Here is a server that builds HTML by concatenation:',
            },
            {
              kind: 'code',
              lang: 'js',
              caption: 'Vulnerable',
              code: `app.get('/search', (req, res) => {
  const q = req.query.q;
  res.send('<h1>Results for ' + q + '</h1>');
});`,
            },
            {
              kind: 'p',
              text: 'If someone sends a link with `?q=<img src=x onerror=alert(document.domain)>`, the browser parses that as a real image tag and runs the `onerror` code. In a lab, `alert` proves the point; a real attacker would run something less visible.',
            },
            {
              kind: 'p',
              text: 'The fix is **output encoding**: convert characters that mean something in HTML into harmless entities, so they are displayed as text instead of parsed as markup.',
            },
            {
              kind: 'code',
              lang: 'js',
              caption: 'Fixed',
              code: `function escapeHtml(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

app.get('/search', (req, res) => {
  res.send('<h1>Results for ' + escapeHtml(req.query.q ?? '') + '</h1>');
});`,
            },
            {
              kind: 'p',
              text: 'In practice you rarely write this yourself. Modern template engines and frameworks encode by default: React escapes values in `{q}`, and most server templates escape `{{ q }}`. The danger is in the escape hatches that skip encoding.',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `// Risky: these interpret strings as HTML
element.innerHTML = userInput;
document.write(userInput);
// React: <div dangerouslySetInnerHTML={{ __html: userInput }} />

// Safe: these treat strings as plain text
element.textContent = userInput;
// React: <div>{userInput}</div>`,
            },
            { kind: 'h', text: 'Context matters' },
            {
              kind: 'p',
              text: 'HTML encoding is right for text between tags and inside quoted attributes. Other places need other rules:',
            },
            {
              kind: 'list',
              items: [
                '**URLs** in `href` or `src`: a value like `javascript:alert(1)` runs code when clicked. Allow only `https:` (and maybe `mailto:`) schemes.',
                '**Inside `<script>` blocks or event handlers**: avoid putting user data there. Pass data through a `data-` attribute or a JSON endpoint instead.',
                '**When you must allow some HTML** (for example rich text comments): use a well-maintained sanitizer library that removes scripts and dangerous attributes, never your own regex.',
              ],
            },
            { kind: 'h', text: 'Finding XSS in your own code' },
            {
              kind: 'p',
              text: 'XSS bugs hide where data crosses from "a string" into "markup". A quick review routine catches most of them:',
            },
            {
              kind: 'list',
              ordered: true,
              items: [
                'Search the code for `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write` and `dangerouslySetInnerHTML`, and trace where each value comes from.',
                'Look for server code that builds HTML with string concatenation or template literals instead of a template engine.',
                'Find every place a URL from users becomes an `href` or `src`, and check the scheme is restricted.',
                'Check any template syntax that turns off escaping, which most engines offer for "trusted" HTML.',
                'Remember stored data: a value that was safe when saved can still be displayed unsafely somewhere else, such as an admin page.',
              ],
            },
            { kind: 'h', text: 'Defense in depth: CSP and cookies' },
            {
              kind: 'p',
              text: 'A **Content Security Policy** is an HTTP response header that tells the browser which scripts may run. A strict policy can block injected inline scripts even if an encoding bug slips through:',
            },
            {
              kind: 'code',
              lang: 'text',
              code: `Content-Security-Policy: default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'`,
            },
            {
              kind: 'p',
              text: "Also mark session cookies `HttpOnly`, so scripts cannot read them. These layers reduce damage; they do not replace encoding. MDN's [Web security](https://developer.mozilla.org/en-US/docs/Web/Security) pages explain CSP and cookie attributes in detail.",
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Lab time: the cross-site scripting section of the [Web Security Academy](https://portswigger.net/web-security) starts with apprentice labs on reflected and stored XSS into HTML context with nothing encoded.',
            },
          ],
          takeaways: [
            "XSS lets an attacker run JavaScript in other users' browsers on your site.",
            'Encode output for the context it lands in; frameworks do this by default.',
            'Watch the escape hatches: innerHTML, document.write, dangerouslySetInnerHTML.',
            'Allow only safe URL schemes and sanitize rich HTML with a proven library.',
            'CSP and HttpOnly cookies limit the damage but do not replace encoding.',
          ],
          exercise: {
            title: 'Module project: solve three beginner labs',
            steps: [
              'Solve the apprentice lab on reflected XSS into HTML context with nothing encoded.',
              'Solve the apprentice lab on stored XSS into HTML context with nothing encoded.',
              'Together with your SQL injection lab from the last lesson, you now have three solved labs.',
              'For each lab, write three lines: what the bug was, how you exploited it, and the code change that fixes it.',
              'Search your own front-end code for `innerHTML` or `dangerouslySetInnerHTML` and check every use.',
            ],
          },
          quiz: [
            {
              question: "Which is the safe way to show a user's name in the page with plain JavaScript?",
              options: [
                'element.innerHTML = name',
                'document.write(name)',
                'element.textContent = name',
                'element.outerHTML = name',
              ],
              answer: 2,
              explain: 'textContent sets text and never parses HTML, so markup in the name is displayed, not run.',
            },
            {
              question: 'What does a strict Content Security Policy add?',
              options: [
                'It replaces the need for output encoding',
                'It can stop injected scripts from running if an encoding bug slips through',
                'It encrypts the page',
              ],
              answer: 1,
              explain: 'CSP is a second layer: the browser refuses scripts the policy does not allow.',
            },
          ],
        },
      ],
    },
    {
      lessons: [
        {
          title: 'Authentication and sessions',
          minutes: 30,
          summary:
            'Build login the safe way: hash passwords with Argon2id or bcrypt, issue strong session cookies, and protect state-changing requests from cross-site request forgery.',
          body: [
            {
              kind: 'p',
              text: '**Authentication** answers "who are you?". A **session** remembers the answer across requests so the user does not log in on every click. Both are easy to get subtly wrong, and mistakes here let attackers become your users. Whenever you can, use a well-tested library or identity provider. This lesson explains what those tools do, so you can configure them correctly and review code that uses them.',
            },
            { kind: 'h', text: 'Storing passwords' },
            {
              kind: 'p',
              text: 'Never store passwords in plain text or encrypted with a key; store a **hash** that cannot be turned back into the password. Fast hashes like SHA-256 are the wrong tool, because attackers who steal the database can try enormous numbers of guesses per second. Password hashing functions are deliberately slow and use a random **salt** per password so identical passwords get different hashes.',
            },
            {
              kind: 'code',
              lang: 'js',
              caption: 'Vulnerable',
              code: `const hash = crypto.createHash('sha256').update(password).digest('hex');
await db.query('INSERT INTO users (email, password_hash) VALUES ($1, $2)', [email, hash]);`,
            },
            {
              kind: 'code',
              lang: 'js',
              caption: 'Fixed with the argon2 package (Argon2id is its default)',
              code: `import argon2 from 'argon2';

// sign-up
const hash = await argon2.hash(password, { type: argon2.argon2id });
await db.query('INSERT INTO users (email, password_hash) VALUES ($1, $2)', [email, hash]);

// login
const user = await findUserByEmail(email);
const ok = user ? await argon2.verify(user.password_hash, password) : false;
if (!ok) return res.status(401).send('Invalid email or password');`,
            },
            {
              kind: 'p',
              text: 'The stored string includes the algorithm, parameters and salt, so you can raise the cost later. If Argon2 is not available, **bcrypt** is a sound choice. Return the same message for "no such user" and "wrong password", and rate-limit login attempts per account and per IP address.',
            },
            { kind: 'h', text: 'Session cookies' },
            {
              kind: 'p',
              text: 'After a successful login, create a long random session ID (at least 128 bits from a secure random generator), store it server-side, and send it in a cookie with safe attributes:',
            },
            {
              kind: 'code',
              lang: 'text',
              code: `Set-Cookie: session=3q2-7w...; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=86400`,
            },
            {
              kind: 'table',
              head: ['Attribute', 'What it does'],
              rows: [
                ['`HttpOnly`', 'JavaScript cannot read the cookie, which limits damage from XSS'],
                ['`Secure`', 'Sent only over HTTPS'],
                ['`SameSite=Lax` or `Strict`', 'Not sent on most cross-site requests, a strong defense against CSRF'],
                ['`Max-Age` / `Expires`', 'Limits how long the session lives'],
              ],
            },
            {
              kind: 'list',
              items: [
                '**Issue a new session ID at login** (and when privileges change). Reusing a pre-login ID allows session fixation.',
                '**Expire sessions**: an idle timeout plus an absolute limit.',
                '**Log out for real**: delete the session on the server, not just the cookie.',
                '**Ask again** for the password or second factor before sensitive actions such as changing email or password.',
              ],
            },
            { kind: 'h', text: 'Cross-site request forgery (CSRF)' },
            {
              kind: 'p',
              text: "Browsers attach cookies to requests automatically. Without protection, a page on another site could contain a hidden form that posts to `https://yourapp.example/account/email`, and the victim's browser would send their session cookie along. The server would see a valid, logged-in request it never meant to accept.",
            },
            {
              kind: 'code',
              lang: 'html',
              caption: 'What a malicious page could contain (conceptual)',
              code: `<form action="https://yourapp.example/account/email" method="POST">
  <input type="hidden" name="email" value="attacker@example.net">
</form>
<script>document.forms[0].submit()</script>`,
            },
            {
              kind: 'p',
              text: 'Defenses, best used together:',
            },
            {
              kind: 'list',
              ordered: true,
              items: [
                '**SameSite cookies**: with `Lax` or `Strict`, the browser does not send the session cookie on this cross-site POST.',
                '**CSRF tokens**: put a random per-session token in every form and require it on every state-changing request. The other site cannot read your pages, so it cannot know the token.',
                '**Never change state on GET**: GET requests should only read data.',
                '**Check `Origin`** on state-changing requests and reject unexpected origins.',
              ],
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<form action="/account/email" method="POST">
  <input type="hidden" name="csrf_token" value="{{ csrfToken }}">
  <input type="email" name="email">
  <button>Save</button>
</form>`,
            },
            {
              kind: 'p',
              text: 'The [Web Security Academy](https://portswigger.net/web-security) has free topics and labs on authentication, CSRF and SameSite cookies if you want to see these attacks in action.',
            },
          ],
          takeaways: [
            'Hash passwords with Argon2id or bcrypt, never a fast hash or plain text.',
            'Use long random session IDs in HttpOnly, Secure, SameSite cookies.',
            'Issue a new session ID at login and really delete sessions at logout.',
            'Stop CSRF with SameSite cookies, CSRF tokens and no state changes on GET.',
            'Prefer proven libraries over home-made authentication.',
          ],
          exercise: {
            title: 'Review a login flow',
            steps: [
              'Pick a small app (your own or an open-source example) that has sign-up and login.',
              'Find where passwords are hashed and note the algorithm. Flag anything that is not Argon2id, bcrypt or another slow password hash.',
              "Log in and inspect the session cookie in your browser's developer tools. Write down which attributes it has.",
              'Check whether the session ID changes after login and whether logout invalidates it on the server.',
              'List every form that changes state and check for a CSRF token or SameSite protection.',
            ],
          },
          quiz: [
            {
              question: 'Why is SHA-256 a poor choice for storing passwords?',
              options: [
                'It is not a real hash function',
                'It is fast, so stolen hashes can be guessed very quickly',
                'It produces hashes that are too long',
                'It cannot be used with salts',
              ],
              answer: 1,
              explain: 'Password hashes should be slow; Argon2id and bcrypt are designed to make each guess expensive.',
            },
            {
              question: 'Which cookie attribute mainly protects against CSRF?',
              options: ['HttpOnly', 'Max-Age', 'SameSite'],
              answer: 2,
              explain: 'SameSite stops the browser from sending the cookie on most cross-site requests.',
            },
          ],
        },
        {
          title: 'Access control',
          minutes: 25,
          summary:
            'Make sure every request is checked on the server for who may do what, and avoid insecure direct object references and privilege escalation.',
          body: [
            {
              kind: 'p',
              text: 'Authentication tells you who the user is. **Access control** (authorization) decides what they may do. Broken access control appears near the top of recent OWASP Top 10 editions because it is easy to forget a check, and one missing check can expose every record in the system.',
            },
            { kind: 'h', text: 'The golden rule: check on the server, every time' },
            {
              kind: 'p',
              text: 'Hiding an "Admin" button in the UI does not stop anyone from sending the request directly. Every request that reads or changes data must be checked on the server, against the logged-in user, regardless of what the UI shows. Assume users can edit any URL, form field, header or JSON body.',
            },
            { kind: 'h', text: 'Insecure direct object references (IDOR)' },
            {
              kind: 'p',
              text: 'The most common access control bug: the app uses an ID from the request to load a record, but never checks that the record belongs to the user.',
            },
            {
              kind: 'code',
              lang: 'js',
              caption: 'Vulnerable: any logged-in user can read any invoice',
              code: `app.get('/invoices/:id', requireLogin, async (req, res) => {
  const { rows } = await db.query('SELECT * FROM invoices WHERE id = $1', [req.params.id]);
  if (!rows[0]) return res.sendStatus(404);
  res.json(rows[0]);
});`,
            },
            {
              kind: 'code',
              lang: 'js',
              caption: 'Fixed: the ownership check is part of the query',
              code: `app.get('/invoices/:id', requireLogin, async (req, res) => {
  const { rows } = await db.query(
    'SELECT * FROM invoices WHERE id = $1 AND owner_id = $2',
    [req.params.id, req.user.id],
  );
  if (!rows[0]) return res.sendStatus(404);
  res.json(rows[0]);
});`,
            },
            {
              kind: 'p',
              text: "Putting the owner filter into the query means you cannot forget it in a later step. Returning 404 rather than 403 for other people's records also avoids confirming that the ID exists. Random IDs such as UUIDs make guessing harder, but they are **not** a replacement for the check: IDs leak through links, logs and screenshots.",
            },
            { kind: 'h', text: 'Other common mistakes' },
            {
              kind: 'table',
              head: ['Mistake', 'Example', 'Fix'],
              rows: [
                [
                  'Vertical escalation',
                  'A normal user calls `/admin/users/delete`',
                  'Check the role on every admin route, ideally with shared middleware',
                ],
                [
                  'Mass assignment',
                  'Sending `{"name":"Ann","role":"admin"}` to the profile update endpoint',
                  'Copy only allowed fields from the request body',
                ],
                [
                  'Trusting client data',
                  'A hidden field `price` or a cookie `isAdmin=true`',
                  'Look up prices and roles on the server',
                ],
                [
                  'Forgotten paths',
                  'The web page checks permissions but the API or export endpoint does not',
                  'Apply checks in a shared service layer used by every entry point',
                ],
              ],
            },
            {
              kind: 'code',
              lang: 'js',
              caption: 'Avoiding mass assignment',
              code: `// Vulnerable: every field from the client is written
await updateUser(req.user.id, req.body);

// Fixed: only the fields users may change
const { name, bio } = req.body;
await updateUser(req.user.id, { name, bio });`,
            },
            { kind: 'h', text: 'Designing access control' },
            {
              kind: 'list',
              items: [
                '**Deny by default**: a new route should be closed until you decide who may use it.',
                '**Centralize** checks in middleware or a policy function such as `can(user, "edit", invoice)` instead of scattering `if` statements.',
                '**Least privilege**: give users, services and database accounts only what they need.',
                "**Test it**: write automated tests that log in as user A and try to read and change user B's data. They should fail.",
                '**Log denials**: many denied requests from one account may be someone probing.',
              ],
            },
            {
              kind: 'p',
              text: 'An automated version of the same test belongs in your test suite. Here is the idea with a typical HTTP testing helper; the details depend on your framework:',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `test('users cannot read each other's invoices', async () => {
  const alice = await loginAs('alice');
  const bob = await loginAs('bob');
  const invoice = await createInvoice(alice, { amount: 100 });

  const res = await bob.get(\`/invoices/\${invoice.id}\`);
  expect(res.status).toBe(404);
});`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'A fast manual test: open two browsers, log in as two different users, and replay requests from one session with IDs from the other. The [Web Security Academy](https://portswigger.net/web-security) access control topic has apprentice labs on exactly this.',
            },
          ],
          takeaways: [
            'Authorization must be checked on the server for every request.',
            'IDOR happens when an ID from the request is used without an ownership check.',
            'Put ownership filters in the query and copy only allowed fields from requests.',
            'Deny by default and centralize permission checks.',
            "Write tests where one user tries to access another user's data.",
          ],
          exercise: {
            title: 'Hunt for IDOR in a lab and your code',
            steps: [
              'Solve one apprentice access control lab on the Web Security Academy.',
              'In an app of your own, list every route that takes an ID in the URL or body.',
              'For each, confirm the query checks that the record belongs to (or is shared with) the current user.',
              'Find every update endpoint and confirm it copies only allowed fields.',
              "Write one automated test that proves user A cannot read user B's record.",
            ],
          },
          quiz: [
            {
              question: 'The UI hides the delete button from normal users. Is the delete endpoint protected?',
              options: [
                'Yes, users cannot click what they cannot see',
                'No, the server must still check the role on every request',
                'Only if the button is removed from the HTML entirely',
              ],
              answer: 1,
              explain: 'Anyone can send the HTTP request directly; only a server-side check stops them.',
            },
            {
              question: 'Do random UUIDs as record IDs fix IDOR?',
              options: [
                'Yes, they cannot be guessed',
                'Only for admin routes',
                'They make guessing harder but you still need an ownership check',
                'Yes, if they are version 4',
              ],
              answer: 2,
              explain: 'IDs leak through URLs, logs and sharing; authorization must not depend on secrecy of IDs.',
            },
          ],
        },
        {
          title: 'Secrets and configuration',
          minutes: 25,
          summary:
            'Keep API keys, passwords and tokens out of your code and Git history, load them safely at run time, and know what to do when one leaks.',
          body: [
            {
              kind: 'p',
              text: 'Every real app has **secrets**: database passwords, API keys, signing keys, tokens for other services. Leaked secrets are one of the most common ways small projects get compromised, because they are easy to commit by accident and automated tools scan public code for them constantly. This lesson covers where secrets should live and what to do when one escapes.',
            },
            { kind: 'h', text: 'Keep secrets out of code' },
            {
              kind: 'code',
              lang: 'js',
              caption: 'Vulnerable: the key is in the source and in Git history forever',
              code: `const stripe = new Stripe('sk_live_51Hxxxxxxxxxxxxxxxx');`,
            },
            {
              kind: 'code',
              lang: 'js',
              caption: 'Fixed: read from the environment and fail fast if missing',
              code: `const key = process.env.PAYMENT_API_KEY;
if (!key) throw new Error('PAYMENT_API_KEY is not set');
const payments = new PaymentClient(key);`,
            },
            {
              kind: 'p',
              text: 'Follow the twelve-factor idea: **code** is the same in every environment, and **configuration** (including secrets) comes from the environment. Locally, a `.env` file is convenient, but it must never be committed:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `# .gitignore
.env
.env.*
!.env.example

# .env.example is committed and documents the names, with no real values:
# DATABASE_URL=
# PAYMENT_API_KEY=`,
            },
            { kind: 'h', text: 'Where secrets live in production' },
            {
              kind: 'table',
              head: ['Place', 'Good for', 'Notes'],
              rows: [
                [
                  'CI secrets (for example GitHub Actions secrets)',
                  'Deploy keys, registry tokens',
                  'Masked in logs; scope to an environment',
                ],
                [
                  'A `.env` file on the server',
                  'Small single-server apps',
                  'Mode `600`, owned by the app user, not in Git',
                ],
                [
                  'A secrets manager from your cloud or a tool like Vault',
                  'Teams and larger systems',
                  'Access control, audit logs, rotation',
                ],
              ],
            },
            {
              kind: 'list',
              items: [
                'Use **different secrets per environment**: a development key must never work in production.',
                'Give each key the **smallest scope** the provider allows, such as read-only or one project.',
                'Do not put secrets in Docker images, front-end bundles, URLs or log messages. Anything shipped to the browser is public.',
                'Rotate secrets periodically and whenever someone with access leaves.',
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: "Environment variables that start with a framework's public prefix (for example `VITE_` or `NEXT_PUBLIC_`) are embedded into the JavaScript sent to browsers. Never put a secret in one.",
            },
            { kind: 'h', text: 'When a secret leaks' },
            {
              kind: 'p',
              text: 'If a secret was ever committed, pushed, pasted into a chat or shown in a screenshot, treat it as compromised. Deleting the line in a new commit is not enough: the old value is still in Git history and possibly in forks and clones.',
            },
            {
              kind: 'list',
              ordered: true,
              items: [
                '**Revoke or rotate** the secret at the provider immediately. This is the step that actually stops misuse.',
                'Deploy the new secret to the places that need it.',
                "Check the provider's logs for use of the old key since it leaked.",
                'Then clean history if you want to, using a tool built for rewriting history, knowing that copies may already exist.',
                'Add prevention: secret scanning on your repository and a pre-commit hook.',
              ],
            },
            {
              kind: 'p',
              text: 'GitHub offers secret scanning and push protection for repositories, and open-source tools such as gitleaks can scan a repository and its history locally. Run one on your projects:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `# scan the full history of the current repository
gitleaks git -v .
# list files that git is ignoring, to confirm .env is excluded
git status --ignored`,
            },
            { kind: 'h', text: 'Loading secrets on a small server' },
            {
              kind: 'p',
              text: "On a single Linux server, a protected environment file loaded by systemd or Docker Compose is a reasonable, simple setup. Make sure only the app's user can read it:",
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `sudo install -m 600 -o app -g app /dev/null /etc/myapp/env
sudoedit /etc/myapp/env          # add DATABASE_URL=..., PAYMENT_API_KEY=...
# in the systemd unit:   EnvironmentFile=/etc/myapp/env
# or in compose.yaml:    env_file: /etc/myapp/env`,
            },
            { kind: 'h', text: 'Safe configuration' },
            {
              kind: 'p',
              text: "Configuration mistakes are their own OWASP category. Turn off debug mode and detailed error pages in production, change every default password, remove sample apps and unused endpoints, and send security headers. MDN's [Web security](https://developer.mozilla.org/en-US/docs/Web/Security) section describes headers such as `Strict-Transport-Security` and `Content-Security-Policy`.",
            },
          ],
          takeaways: [
            'Secrets belong in the environment or a secrets manager, never in code.',
            'Commit a .env.example with names only and ignore the real .env.',
            'Anything sent to the browser, including public env variables, is public.',
            'A leaked secret must be revoked and rotated first; deleting the commit is not enough.',
            'Turn on secret scanning and turn off debug settings in production.',
          ],
          exercise: {
            title: 'Module project: a security review of a small app',
            steps: [
              'Pick a small app you built or an open-source one, and scan its full history for secrets.',
              'Check that `.env` is ignored, a `.env.example` exists, and no secret is in the front-end bundle.',
              "Review its login, session cookies and CSRF protection using the previous lesson's checklist.",
              'Review three routes that take IDs for access control, and check for mass assignment.',
              'Write a one-page report: each finding, its risk (high, medium, low), and a concrete fix.',
            ],
          },
          quiz: [
            {
              question:
                'You pushed an API key to GitHub and deleted it in the next commit. What is the most important step?',
              options: [
                'Nothing, it is deleted now',
                'Make the repository private',
                'Revoke and rotate the key at the provider',
              ],
              answer: 2,
              explain: 'The key remains in history and may already be copied; only revoking it stops misuse.',
            },
            {
              question: 'Why is `VITE_PAYMENT_SECRET` a bad place for a secret key?',
              options: [
                'Vite variables are not supported in production',
                'Public-prefixed variables are bundled into code sent to every browser',
                'The name is too long',
                'Vite encrypts it with a weak cipher',
              ],
              answer: 1,
              explain: 'Variables with a public prefix are embedded in the client bundle, which anyone can read.',
            },
          ],
        },
      ],
    },
    {
      lessons: [
        {
          title: 'Personal data and privacy',
          minutes: 20,
          summary:
            'Learn what counts as personal data, why collecting less is the best protection, and the practical habits that keep customer data safe.',
          body: [
            {
              kind: 'p',
              text: "If you handle information about people, you have a responsibility to them. Many countries have data protection laws, such as the GDPR in the European Union, and their details differ. This lesson is not legal advice; it covers the principles behind most of these laws and the everyday engineering habits that follow from them. When you work on a real product, ask your company's legal or privacy contact which rules apply.",
            },
            { kind: 'h', text: 'What counts as personal data?' },
            {
              kind: 'p',
              text: '**Personal data** is any information about an identifiable person. That is broader than most people think: not only names and email addresses, but also IP addresses, device IDs, location history, order histories and free-text notes that mention someone. Some kinds are especially sensitive, such as health data, financial data, government ID numbers, biometric data and precise location, and deserve extra protection.',
            },
            { kind: 'h', text: 'Principles that guide good practice' },
            {
              kind: 'table',
              head: ['Principle', 'In practice'],
              rows: [
                [
                  'Data minimization',
                  'Collect only what you need for a clear purpose. Do you really need a birth date, or just "over 18: yes"?',
                ],
                ['Purpose limitation', 'Use data only for the reason you collected it and told people about'],
                ['Storage limitation', 'Delete data when you no longer need it, with a defined retention period'],
                ['Security', 'Protect it with access control, encryption and monitoring'],
                ['Transparency', 'Tell people clearly what you collect and why'],
                ['Individual rights', "Be able to show, correct, export and delete a person's data on request"],
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Data you never collected cannot leak. Minimization is the cheapest security control there is.',
            },
            { kind: 'h', text: 'Engineering habits' },
            {
              kind: 'list',
              items: [
                '**Map your data**: keep a simple list of what personal data you store, where, why and for how long. You cannot protect what you do not know about.',
                '**Encrypt in transit and at rest**: HTTPS everywhere, encrypted disks and database backups.',
                '**Limit access**: only the people and services that need personal data should be able to read it. Log access to sensitive records.',
                '**Avoid copying production data**: do not use real customer data in development or testing. Use generated test data, or a carefully anonymized copy.',
                '**Know your vendors**: analytics, email and support tools all receive personal data. Share only what they need.',
                '**Plan deletion**: when a user deletes their account, remove or anonymize their data in the database, caches, search indexes and, over time, backups.',
              ],
            },
            {
              kind: 'p',
              text: 'A small schema decision can make a big difference. For example, instead of storing a full date of birth when you only need an age check, store the result:',
            },
            {
              kind: 'code',
              lang: 'sql',
              code: `-- Collects more than needed
CREATE TABLE customers (id uuid PRIMARY KEY, email text NOT NULL, date_of_birth date NOT NULL);

-- Collects only what the feature needs
CREATE TABLE customers (id uuid PRIMARY KEY, email text NOT NULL, age_verified_at timestamptz);`,
            },
            { kind: 'h', text: 'Pseudonymization and anonymization' },
            {
              kind: 'p',
              text: '**Pseudonymized** data replaces direct identifiers with a code, such as a user ID instead of a name. It is still personal data, because someone with the mapping can link it back. **Anonymized** data cannot reasonably be linked to a person at all, which is harder than it looks: a combination of postal code, birth date and gender can single out many individuals. Treat "anonymous" datasets with caution and aggregate where you can.',
            },
            {
              kind: 'p',
              text: 'The OWASP community publishes privacy guidance alongside the [OWASP Top 10](https://owasp.org/www-project-top-ten/), and the "Cryptographic failures" category is a reminder that sensitive data needs protection wherever it travels or rests.',
            },
          ],
          takeaways: [
            'Personal data is anything about an identifiable person, including IPs and device IDs.',
            'Collect the minimum, use it only for its purpose, and delete it on schedule.',
            'Keep a data map of what you store, where and why.',
            'Do not use real customer data in development or testing.',
            'Pseudonymized data is still personal data; true anonymization is hard.',
          ],
          exercise: {
            title: 'Make a data map',
            steps: [
              'Choose an app you work on or know well and list every place it stores data: database tables, logs, analytics, email tools, backups.',
              'For each, note which personal data fields it holds and why the app needs them.',
              'Mark any field that is not needed, or that could be replaced with something less sensitive.',
              'Write a retention period for each kind of data, such as "deleted 30 days after account closure".',
              "List what would need to happen to fully delete one user's data.",
            ],
          },
          quiz: [
            {
              question: 'Which of these is personal data?',
              options: [
                'Only names and email addresses',
                "An IP address linked to a user's visits",
                'The total number of daily visitors',
              ],
              answer: 1,
              explain: "An IP address tied to someone's activity can identify them; aggregate counts generally cannot.",
            },
            {
              question: 'What is the most effective way to reduce the impact of a future data breach?',
              options: [
                'Collect and keep only the data you actually need',
                'Store data in more places for redundancy',
                'Use longer table names',
                'Copy production data to test environments',
              ],
              answer: 0,
              explain: 'Data you do not have cannot be stolen; minimization reduces the impact of every incident.',
            },
          ],
        },
        {
          title: 'Logging without leaking',
          minutes: 25,
          summary:
            'Log the events you need to detect and investigate problems, while keeping passwords, tokens and personal data out of your logs.',
          body: [
            {
              kind: 'p',
              text: 'Logs are how you find out that something is wrong and reconstruct what happened. Not logging enough is a real risk; OWASP lists logging and monitoring failures as a Top 10 category. But logs are also copied, shipped to other services, kept for months and read by many people. A password or token in a log file is a leak waiting to happen. Good logging balances both.',
            },
            { kind: 'h', text: 'What to log' },
            {
              kind: 'list',
              items: [
                'Logins, failed logins, logouts and password or 2FA changes.',
                'Access control failures, such as a user requesting a record they do not own.',
                'Admin actions and changes to permissions or settings.',
                'Input validation failures that look like attacks.',
                'Server errors, with enough context to debug them.',
              ],
            },
            {
              kind: 'p',
              text: 'For each event, record **when** (a UTC timestamp), **who** (a user ID, not their name or email), **what** (an event name), **where** (route, service) and the **outcome**. A request ID that appears in every log line of one request makes investigations much easier.',
            },
            { kind: 'h', text: 'What never to log' },
            {
              kind: 'table',
              head: ['Never log', 'Why'],
              rows: [
                ['Passwords, even failed ones', 'A failed password is often a typo of the real one'],
                ['Session IDs, API keys, access tokens', 'Anyone reading the log could use them'],
                ['2FA secrets and one-time codes', 'They are credentials'],
                ['Full payment card numbers and similar financial data', 'Highly sensitive and often regulated'],
                ['Full request bodies and headers by default', 'They contain all of the above'],
              ],
            },
            {
              kind: 'p',
              text: 'Be careful with personal data too. Log a user ID rather than an email address, and avoid free-text fields. If you need to correlate a token, log only a short prefix, such as the first six characters.',
            },
            {
              kind: 'code',
              lang: 'js',
              caption: 'Leaky',
              code: `logger.info('login attempt', { body: req.body, headers: req.headers });
// writes the password field and the Cookie and Authorization headers`,
            },
            {
              kind: 'code',
              lang: 'js',
              caption: 'Safer: log chosen fields only, with structure',
              code: `logger.info({
  event: 'login_failed',
  userId: user?.id ?? null,
  ip: req.ip,
  requestId: req.id,
});`,
            },
            {
              kind: 'p',
              text: 'Most structured loggers can also **redact** known sensitive paths as a safety net. For example, with pino:',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `import pino from 'pino';

const logger = pino({
  redact: ['req.headers.authorization', 'req.headers.cookie', '*.password', '*.token'],
});`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Redaction lists only catch what you thought of. Treat them as a backup, not the main defense: the main defense is never passing whole objects like `req.body` to the logger.',
            },
            {
              kind: 'p',
              text: 'Put together, a useful security log line is small, structured and free of secrets:',
            },
            {
              kind: 'code',
              lang: 'text',
              code: `{"time":"2026-03-14T09:12:44.512Z","level":"warn","event":"access_denied",
 "userId":"018f3c2e-7b1a-7c4e-9a55-3f2d1e0b9c71","route":"GET /invoices/:id",
 "requestId":"req_7f3a9c","ip":"198.51.100.24"}`,
            },
            { kind: 'h', text: 'Log injection and storage' },
            {
              kind: 'p',
              text: 'Logs are input too. If you write user-controlled text into plain-text logs, an attacker can include newline characters to forge fake log lines. **Structured logging** (JSON with separate fields) avoids most of this because values are encoded. If you build a log viewer, encode log values when displaying them, or a stored XSS payload in a username will run in your admin panel.',
            },
            {
              kind: 'list',
              items: [
                'Restrict who can read logs, and log access to the log system itself.',
                'Set a retention period; keeping logs forever keeps the risk forever.',
                'Send logs off the server, so an attacker who gets in cannot simply delete them.',
                'Turn important security events into **alerts**, such as many failed logins or a new admin user.',
              ],
            },
            {
              kind: 'p',
              text: "MDN's [Web security](https://developer.mozilla.org/en-US/docs/Web/Security) pages and the [OWASP Top 10](https://owasp.org/www-project-top-ten/) both discuss why visibility matters for detecting attacks.",
            },
          ],
          takeaways: [
            'Log security events with when, who, what, where and the outcome.',
            'Never log passwords, tokens, session IDs, 2FA codes or full card numbers.',
            'Log chosen fields with a structured logger, not whole requests.',
            'Use redaction as a safety net and encode log values when displaying them.',
            'Restrict access to logs, set retention, and alert on key events.',
          ],
          exercise: {
            title: "Audit an app's logs",
            steps: [
              'Run an app you know, sign up, log in, fail a login and change a password.',
              'Read the resulting logs and highlight any password, token, cookie or email address.',
              'Search the code for logger calls that pass `req`, `req.body`, `req.headers` or whole user objects.',
              'Replace them with explicit fields and add a redaction list for sensitive paths.',
              'Confirm failed logins and access denials are logged with a user ID and request ID.',
            ],
          },
          quiz: [
            {
              question: 'Why should failed login passwords not be logged?',
              options: [
                'They take up too much space',
                'They are often a small typo of the real password',
                'Logging them is slow',
              ],
              answer: 1,
              explain: 'A wrong password is frequently close to the right one, so it is sensitive too.',
            },
            {
              question: 'What is the best primary defense against secrets ending up in logs?',
              options: [
                'A long redaction list',
                'Deleting logs every night',
                'Encrypting the log files',
                'Logging only explicitly chosen fields instead of whole objects',
              ],
              answer: 3,
              explain: 'If you never pass whole requests to the logger, secrets cannot slip in; redaction is a backup.',
            },
          ],
        },
        {
          title: 'What to do when something goes wrong',
          minutes: 25,
          summary:
            'Follow a calm, repeatable incident response process: detect, contain, fix, recover and learn, and prepare a checklist before you need it.',
          body: [
            {
              kind: 'p',
              text: 'Sooner or later something will go wrong: a leaked key, a compromised account, a suspicious login, a bug that exposed data. What you do in the first hours matters more than anything else. Teams that respond well are not luckier; they prepared a simple plan beforehand and followed it calmly.',
            },
            { kind: 'h', text: 'The incident response cycle' },
            {
              kind: 'p',
              text: 'Most incident response guides describe the same phases. You will often move back and forth between them:',
            },
            {
              kind: 'table',
              head: ['Phase', 'Goal', 'Examples'],
              rows: [
                [
                  'Prepare',
                  'Be ready before anything happens',
                  'Contacts list, access to logs, backups, this checklist',
                ],
                [
                  'Detect and analyze',
                  'Confirm what is happening and how big it is',
                  'Read logs, check alerts, ask "what changed?"',
                ],
                [
                  'Contain',
                  'Stop it getting worse',
                  'Revoke keys, disable an account, block an IP, take a feature offline',
                ],
                ['Eradicate', 'Remove the cause', 'Patch the bug, remove malware, close the open port'],
                [
                  'Recover',
                  'Return to normal safely',
                  'Restore from clean backups, rotate all related secrets, monitor closely',
                ],
                ['Learn', 'Make it less likely to happen again', 'Blameless review, action items with owners'],
              ],
            },
            { kind: 'h', text: 'The first hour' },
            {
              kind: 'list',
              ordered: true,
              items: [
                '**Do not panic and do not hide it.** Tell the person responsible for security, or your team lead, right away.',
                '**Start a written timeline**: what you noticed, when, and every action you take, with times. You will need this later.',
                '**Contain first**: revoke a leaked secret, force a password reset, disable a compromised account, or put the affected feature into maintenance mode.',
                '**Preserve evidence**: copy relevant logs before they rotate away. Avoid wiping or rebuilding a server before you have saved what you need to understand what happened.',
                '**Use a separate channel** to coordinate if the normal one (email, chat) may be compromised.',
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Do not "hack back" or probe the attacker\'s systems. It can be illegal, can destroy evidence, and rarely helps. Focus on your own systems.',
            },
            {
              kind: 'p',
              text: 'If your app runs on a Linux server, these commands help you look around and contain quickly:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `last -a | head                         # recent logins
sudo grep "Accepted" /var/log/auth.log # successful SSH logins
sudo journalctl --since "2 hours ago" -p warning
sudo usermod -L suspicious_user        # lock an account's password
sudo cp -a /var/log /root/evidence-$(date +%F)   # keep a copy of logs`,
            },
            { kind: 'h', text: 'Communication and obligations' },
            {
              kind: 'p',
              text: 'If personal data may have been exposed, the law in many places requires notifying a regulator and sometimes the affected people, often within a short deadline. You do not have to work out the legal details yourself, but you do need to tell the right people in your organization quickly so they can. When you communicate with users, be clear and honest about what happened, what data was involved, what you have done and what they should do, such as changing a password.',
            },
            { kind: 'h', text: 'Learning from it' },
            {
              kind: 'p',
              text: 'After things are stable, hold a **blameless review**. The question is not "who messed up?" but "how did our systems and processes allow this, and what will we change?". People who fear blame hide mistakes, and hidden mistakes become bigger incidents. Write down the timeline, the root causes, what went well and concrete action items with owners and dates.',
            },
            {
              kind: 'p',
              text: 'The labs on the [Web Security Academy](https://portswigger.net/web-security) and the categories of the [OWASP Top 10](https://owasp.org/www-project-top-ten/) are useful when you write action items: many incidents trace back to one of those well-known categories.',
            },
          ],
          takeaways: [
            'Prepare before an incident: contacts, access to logs, backups and a checklist.',
            'In the first hour, report it, write a timeline, contain and preserve evidence.',
            'Revoke and rotate anything that may be exposed.',
            'Personal data incidents may have legal deadlines; escalate quickly.',
            'Finish with a blameless review and owned action items.',
          ],
          exercise: {
            title: 'Module project: a one-page incident checklist',
            steps: [
              'Write a contacts section: who to tell first, a backup person, and how to reach them outside normal chat.',
              'List where your logs, backups and provider consoles are, and who has access.',
              'Write first-hour steps for three scenarios: a leaked API key, a compromised user account, and exposed personal data.',
              'Add a short timeline template with columns for time, observation and action.',
              'Add a review template: what happened, root causes, what went well, action items with owners.',
              'Run a 20-minute tabletop exercise with a friend or colleague using one scenario, and improve the checklist afterwards.',
            ],
          },
          quiz: [
            {
              question: "You find an attacker's session in your app. What usually comes first?",
              options: [
                'Write the post-incident review',
                'Contain it, for example by revoking the session and disabling the account',
                'Rebuild the server from scratch immediately',
                "Investigate the attacker's own servers",
              ],
              answer: 1,
              explain:
                'Containment stops further damage; rebuilding before saving evidence can destroy what you need to understand.',
            },
            {
              question: 'Why should post-incident reviews be blameless?',
              options: [
                'So people report problems openly and the team fixes root causes',
                'Because nobody is ever at fault',
                'It is required by law',
              ],
              answer: 0,
              explain: 'Fear of blame leads to hidden mistakes; focusing on systems leads to real fixes.',
            },
          ],
        },
      ],
    },
  ],
};

export default content;
