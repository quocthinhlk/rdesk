import type { CourseContent } from '../lesson-types.ts';

const content: CourseContent = {
  slug: 'html-and-css',
  modules: [
    // Module 1: HTML
    {
      lessons: [
        {
          title: 'Elements and attributes',
          minutes: 20,
          summary:
            'Learn what an HTML document is made of: elements, tags and attributes. You will write your first page and open it in a browser.',
          body: [
            {
              kind: 'p',
              text: 'HTML (HyperText Markup Language) describes the **structure** of a web page. It does not decide colors or layout; that is CSS\'s job later in this course. HTML says "this is a heading", "this is a paragraph", "this is a link". Throughout the course you will build one running project: a personal profile site about you. In this lesson you create its first file.',
            },
            { kind: 'h', text: 'Tags and elements' },
            {
              kind: 'p',
              text: 'An **element** is usually written as an opening tag, some content and a closing tag. The closing tag has a slash before the name. Together they wrap the content and give it meaning.',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<p>I build small websites and drink a lot of tea.</p>`,
              caption: 'A paragraph element: opening tag, content, closing tag.',
            },
            {
              kind: 'p',
              text: 'Elements can be **nested** inside each other, like boxes in boxes. Always close the inner element before the outer one. Some elements are **void elements**: they have no content and no closing tag, for example `<img>`, `<br>`, `<meta>` and `<input>`.',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<p>My favorite tool is <strong>a plain text editor</strong>.</p>
<p>Line one<br>Line two</p>`,
            },
            { kind: 'h', text: 'Attributes' },
            {
              kind: 'p',
              text: 'An **attribute** adds extra information to an element. Attributes go inside the opening tag as `name="value"`. A link needs an `href` attribute to know where it goes; an image needs `src` (which file) and `alt` (a text description).',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<a href="https://developer.mozilla.org/en-US/docs/Learn_web_development">Learn web development on MDN</a>
<img src="photo.jpg" alt="Me smiling in front of a bookshelf">
<p class="intro" id="about">Hello!</p>`,
            },
            {
              kind: 'list',
              items: [
                '`class` gives an element one or more names you can target from CSS. Many elements can share a class.',
                '`id` gives an element a unique name. Only one element on a page may use a given id.',
                '`lang` tells browsers and screen readers which language the text is in.',
              ],
            },
            { kind: 'h', text: 'The skeleton of every page' },
            {
              kind: 'p',
              text: 'Every HTML file follows the same outline. The `<head>` holds information about the page (title, character set, links to CSS). The `<body>` holds everything the visitor sees.',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Alex Doe — Profile</title>
  </head>
  <body>
    <h1>Alex Doe</h1>
    <p>I am learning to build websites.</p>
  </body>
</html>`,
              caption: 'index.html — the start of your profile site.',
            },
            {
              kind: 'table',
              head: ['Line', 'What it does'],
              rows: [
                ['`<!DOCTYPE html>`', 'Tells the browser to use modern standards mode.'],
                ['`<meta charset="utf-8">`', 'Lets the page show any character, including accents and emoji.'],
                ['`<meta name="viewport" ...>`', 'Makes the page size itself correctly on phones.'],
                ['`<title>`', 'The text shown in the browser tab and in search results.'],
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Save the file as `index.html` and double-click it to open it in your browser. After each change, save and refresh the tab. Use your browser\'s "View page source" or developer tools (F12) to look at how any page is built.',
            },
            {
              kind: 'p',
              text: 'Browsers are forgiving: if you forget a closing tag they guess what you meant. Do not rely on that. Clean, properly nested HTML is easier to style and easier for assistive technology to understand. The [MDN Learn web development](https://developer.mozilla.org/en-US/docs/Learn_web_development) guide is a reliable reference whenever you want to look up an element.',
            },
            { kind: 'h', text: 'Comments, whitespace and boolean attributes' },
            {
              kind: 'p',
              text: 'A few details trip up almost every beginner. First, **whitespace collapses**: any run of spaces, tabs and line breaks in your HTML is shown as a single space. Pressing Enter five times in your file will not add blank lines on the page; use separate paragraphs, or CSS spacing later. Second, you can leave notes for yourself with **comments**, which browsers ignore.',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<!-- About section: update this every few months -->
<p>I     like
   tea.</p>   <!-- shows as: I like tea. -->

<input type="checkbox" checked>
<button disabled>Not ready yet</button>`,
            },
            {
              kind: 'p',
              text: 'Third, some attributes are **boolean**: their presence alone means "on". `checked`, `disabled` and `required` need no value. Writing `disabled="false"` still disables the button, because the attribute is present. To turn it off, remove the attribute.',
            },
            {
              kind: 'list',
              items: [
                'Always quote attribute values with double quotes; it avoids bugs when a value contains spaces.',
                'Write tag and attribute names in lowercase. HTML does not require it, but it is the common convention.',
                'Indent nested elements by two spaces so you can see the structure at a glance.',
                'Run your page through the W3C Markup Validation Service when something looks wrong; it lists unclosed or misnested tags.',
              ],
            },
          ],
          takeaways: [
            'HTML describes structure and meaning, not appearance.',
            'Most elements have an opening and a closing tag; void elements like `<img>` do not.',
            'Attributes such as `href`, `src`, `alt`, `class` and `id` add information to elements.',
            'Every page has a doctype, an `<html>` element, a `<head>` and a `<body>`.',
          ],
          exercise: {
            title: 'Create your profile page file',
            steps: [
              'Make a new folder called `my-profile` and create an empty file `index.html` inside it.',
              'Type the page skeleton from this lesson by hand (do not paste it), using your own name in `<title>` and `<h1>`.',
              'Add two paragraphs: one about who you are, one about what you want to learn.',
              'Wrap one important phrase in `<strong>` and add a `<br>` somewhere to see the effect.',
              'Open the file in your browser, then open the developer tools and find your `<h1>` in the Elements panel.',
            ],
          },
          quiz: [
            {
              question: 'Which part of an HTML document holds the content the visitor sees?',
              options: ['`<head>`', '`<body>`', '`<meta>`', '`<title>`'],
              answer: 1,
              explain:
                'Visible content goes in `<body>`. The `<head>` holds information about the page, such as its title.',
            },
            {
              question: 'What is true about the `id` attribute?',
              options: [
                'Many elements can share the same id.',
                'It sets the color of an element.',
                'Its value must be unique on the page.',
              ],
              answer: 2,
              explain: 'An id identifies one single element. Use `class` when several elements share a name.',
            },
          ],
        },
        {
          title: 'Headings, lists, links, images',
          minutes: 25,
          summary:
            'Use the everyday building blocks of web content and the semantic elements that give your page a clear outline.',
          body: [
            {
              kind: 'p',
              text: 'Most of the web is made of a handful of elements: headings, paragraphs, lists, links and images. In this lesson you will use all of them to fill in your profile page, and you will group them with semantic layout elements so the structure is clear to browsers, search engines and screen readers.',
            },
            { kind: 'h', text: 'Headings make an outline' },
            {
              kind: 'p',
              text: 'HTML has six heading levels, `<h1>` to `<h6>`. Think of them as a table of contents: one `<h1>` for the page topic, `<h2>` for main sections, `<h3>` for sub-sections. Do not pick a level because of its default size; you can change the size with CSS. Do not skip levels (an `<h4>` directly after an `<h2>`).',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<h1>Alex Doe</h1>
<h2>About me</h2>
<h2>Projects</h2>
<h3>Recipe blog</h3>
<h3>Photo gallery</h3>`,
            },
            { kind: 'h', text: 'Lists' },
            {
              kind: 'p',
              text: 'Use `<ul>` (unordered) when order does not matter and `<ol>` (ordered) when it does, such as steps. Each item is an `<li>`. Lists can be nested by putting a new list inside an `<li>`.',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<h2>Skills</h2>
<ul>
  <li>HTML</li>
  <li>CSS</li>
  <li>Photography</li>
</ul>

<h2>How I start a project</h2>
<ol>
  <li>Sketch the page on paper</li>
  <li>Write the HTML</li>
  <li>Add the styles</li>
</ol>`,
            },
            { kind: 'h', text: 'Links and images' },
            {
              kind: 'p',
              text: 'A link is an `<a>` element with an `href`. The href can be an **absolute URL** (another website), a **relative path** (another file in your site) or a fragment like `#projects` that jumps to the element with that id. Write link text that makes sense on its own: "Read my recipe blog" is better than "click here".',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<a href="https://web.dev/learn/css">Learn CSS on web.dev</a>
<a href="projects.html">See all my projects</a>
<a href="#contact">Jump to contact details</a>
<a href="mailto:alex@example.com">Email me</a>`,
            },
            {
              kind: 'p',
              text: 'An image uses `<img>` with `src` and `alt`. Adding `width` and `height` (the image\'s real pixel size) lets the browser reserve space before the file loads, so the text does not jump around. If the image is purely decorative, use an empty `alt=""` so screen readers skip it.',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<figure>
  <img src="images/alex.jpg" alt="Alex hiking on a mountain trail" width="600" height="400">
  <figcaption>Hiking last summer.</figcaption>
</figure>`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'File names on most web servers are case-sensitive. `Photo.JPG` and `photo.jpg` are different files. Use lowercase names without spaces, like `alex-hiking.jpg`.',
            },
            { kind: 'h', text: 'Semantic page sections' },
            {
              kind: 'p',
              text: 'Instead of wrapping everything in generic `<div>` elements, use elements that describe their role. They look the same by default but carry meaning.',
            },
            {
              kind: 'table',
              head: ['Element', 'Use it for'],
              rows: [
                ['`<header>`', 'Introductory content: site name, logo, main navigation.'],
                ['`<nav>`', 'A block of major navigation links.'],
                ['`<main>`', 'The main content of the page. Use it once per page.'],
                ['`<section>`', 'A themed group of content, usually with a heading.'],
                ['`<article>`', 'Self-contained content such as a blog post or a project card.'],
                ['`<footer>`', 'Closing content: contact details, copyright.'],
              ],
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<body>
  <header>
    <p>Alex Doe</p>
    <nav>
      <a href="#about">About</a>
      <a href="#projects">Projects</a>
      <a href="#contact">Contact</a>
    </nav>
  </header>
  <main>
    <section id="about">
      <h1>Hi, I'm Alex</h1>
      <p>I make small, fast websites.</p>
    </section>
    <section id="projects">
      <h2>Projects</h2>
      <article>
        <h3>Recipe blog</h3>
        <p>A simple blog for family recipes.</p>
      </article>
    </section>
  </main>
  <footer id="contact">
    <p><a href="mailto:alex@example.com">alex@example.com</a></p>
  </footer>
</body>`,
              caption: 'The body of your profile page with a clear outline.',
            },
            { kind: 'h', text: 'Choosing image formats' },
            {
              kind: 'p',
              text: 'Images are usually the heaviest part of a page, so the format matters. Pick by the kind of picture, and export it at roughly the size it will be displayed.',
            },
            {
              kind: 'table',
              head: ['Format', 'Best for'],
              rows: [
                ['JPEG', 'Photos. Small files, no transparency.'],
                ['PNG', 'Screenshots and graphics with sharp edges or transparency.'],
                ['SVG', 'Logos and icons. A vector format that stays sharp at any size.'],
                ['WebP / AVIF', 'Modern formats that are often much smaller than JPEG or PNG at similar quality.'],
              ],
            },
            {
              kind: 'p',
              text: 'Links have one more option worth knowing. `target="_blank"` opens a link in a new tab. Use it sparingly: it takes control away from the visitor, who can always open a new tab themselves. If you do use it, say so in the link text, for example "Read the docs (opens in a new tab)".',
            },
            {
              kind: 'list',
              items: [
                'Do not put block content such as headings inside a `<p>`; the browser will close the paragraph early.',
                'Do not use `<br>` to create space between paragraphs; use separate `<p>` elements and CSS margins.',
                'Do not use a heading just to make text bold; use `<strong>` for importance inside a sentence.',
              ],
            },
          ],
          takeaways: [
            'Choose heading levels by structure, not by size, and use one `<h1>` per page.',
            'Use `<ul>` for unordered items and `<ol>` when order matters.',
            'Links use `href`; write link text that makes sense on its own.',
            'Images need meaningful `alt` text, and `width`/`height` to avoid layout jumps.',
            'Semantic elements like `<header>`, `<main>` and `<footer>` describe the role of content.',
          ],
          exercise: {
            title: 'Fill in your profile page',
            steps: [
              'Add a `<header>` with your name and a `<nav>` that links to `#about`, `#projects` and `#contact`.',
              'Inside `<main>`, add an About section with an `<h1>`, a short paragraph and a photo (any image you own) with good `alt` text.',
              'Add a Skills list with `<ul>` and a "How I work" list with `<ol>`.',
              'Add a Projects section with at least two `<article>` cards, each with an `<h3>` and a paragraph.',
              'Add a `<footer id="contact">` with an email link, then click each nav link to check it jumps to the right place.',
            ],
          },
          quiz: [
            {
              question: 'Which `alt` value is best for a purely decorative divider image?',
              options: [
                '`alt="image"`',
                '`alt=""`',
                'Leave out the `alt` attribute',
                '`alt="decorative divider line"`',
              ],
              answer: 1,
              explain:
                'An empty `alt=""` tells screen readers to skip the image. Leaving `alt` out entirely makes some screen readers read the file name.',
            },
            {
              question: 'You have an `<h2>` section and want a sub-section inside it. Which heading should you use?',
              options: ['`<h3>`', '`<h5>`, because it is smaller', '`<h1>`, because it is more important'],
              answer: 0,
              explain:
                'Headings describe the outline. A sub-section of an `<h2>` is an `<h3>`; size can be changed with CSS.',
            },
          ],
        },
        {
          title: 'Forms',
          minutes: 25,
          summary:
            'Collect input from visitors with form controls, labels and built-in validation, and add a contact form to your profile.',
          body: [
            {
              kind: 'p',
              text: 'Forms let visitors send you information: a search query, a sign-up, a message. HTML gives you many ready-made controls with keyboard support and validation built in. Your job is to pick the right control, label it clearly and say where the data should go.',
            },
            { kind: 'h', text: 'The form element' },
            {
              kind: 'p',
              text: 'A `<form>` wraps the controls. Its `action` attribute is the URL that receives the data and `method` is usually `get` (data goes in the URL, good for searches) or `post` (data goes in the request body, good for messages). Each control needs a `name`; that name becomes the key of the submitted value.',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<form action="/search" method="get">
  <label for="q">Search projects</label>
  <input id="q" name="q" type="search">
  <button type="submit">Search</button>
</form>`,
              caption: 'Submitting this form loads /search?q=whatever-you-typed',
            },
            { kind: 'h', text: 'Labels and input types' },
            {
              kind: 'p',
              text: "Every control needs a `<label>`. Connect them by giving the label a `for` attribute that matches the control's `id`. Now clicking the label focuses the field, and screen readers announce the label when the field gets focus. A placeholder is **not** a replacement for a label: it disappears as soon as you type.",
            },
            {
              kind: 'p',
              text: 'The `type` attribute of `<input>` changes behavior. On phones, `type="email"` shows a keyboard with an @ key and `type="tel"` shows a number pad.',
            },
            {
              kind: 'table',
              head: ['Control', 'Good for'],
              rows: [
                ['`<input type="text">`', 'Short free text such as a name.'],
                ['`<input type="email">`', 'Email addresses; the browser checks the format.'],
                ['`<input type="number">`', 'Numbers, with optional `min`, `max` and `step`.'],
                ['`<input type="checkbox">`', 'Yes/no choices or several independent options.'],
                ['`<input type="radio">`', 'One choice from a small group sharing the same `name`.'],
                ['`<select>`', 'One choice from a longer list.'],
                ['`<textarea>`', 'Multi-line text such as a message.'],
              ],
            },
            { kind: 'h', text: 'A contact form' },
            {
              kind: 'code',
              lang: 'html',
              code: `<form action="https://example.com/contact" method="post">
  <p>
    <label for="name">Your name</label>
    <input id="name" name="name" type="text" autocomplete="name" required>
  </p>
  <p>
    <label for="email">Email</label>
    <input id="email" name="email" type="email" autocomplete="email" required>
  </p>
  <fieldset>
    <legend>What is this about?</legend>
    <label><input type="radio" name="topic" value="work" checked> A project</label>
    <label><input type="radio" name="topic" value="hello"> Just saying hi</label>
  </fieldset>
  <p>
    <label for="message">Message</label>
    <textarea id="message" name="message" rows="5" minlength="10" required></textarea>
  </p>
  <p>
    <label><input type="checkbox" name="copy"> Send me a copy</label>
  </p>
  <button type="submit">Send message</button>
</form>`,
            },
            {
              kind: 'list',
              items: [
                '`<fieldset>` and `<legend>` group related controls, like a set of radio buttons, under one caption.',
                'A label can also wrap its control directly, as with the radio buttons above; then `for` is not needed.',
                "`autocomplete` lets the browser fill in known values like the visitor's name and email.",
              ],
            },
            { kind: 'h', text: 'Built-in validation' },
            {
              kind: 'p',
              text: 'Attributes like `required`, `minlength`, `maxlength`, `min`, `max` and `pattern` make the browser check values before submitting and show a message if something is wrong. This is a convenience for the visitor, not security: anyone can bypass it, so the server that receives the data must check it again.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'A static site has no server of its own to receive form posts. In the Publishing module you will see that many free hosts offer form handling, or you can use a `mailto:` link instead. For now, build the form; it is fine if submitting goes nowhere yet.',
            },
            { kind: 'h', text: 'Buttons and a few more useful attributes' },
            {
              kind: 'p',
              text: 'A `<button>` inside a form is a **submit** button by default. That surprises people when they add a "Show password" or "Clear" button and the form submits. Always write the type: `type="submit"` for the button that sends the form, and `type="button"` for anything else.',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<label for="age">Age</label>
<input id="age" name="age" type="number" min="13" max="120" inputmode="numeric">

<label for="start">Start date</label>
<input id="start" name="start" type="date">

<label for="budget">Budget</label>
<input id="budget" name="budget" type="range" min="0" max="1000" step="50">

<p id="pw-hint">At least 12 characters.</p>
<label for="pw">Password</label>
<input id="pw" name="password" type="password" autocomplete="new-password" aria-describedby="pw-hint">

<button type="button">Show password</button>
<button type="submit">Create account</button>`,
            },
            {
              kind: 'list',
              items: [
                '`disabled` fields cannot be focused and are **not** sent with the form; `readonly` fields can be focused and **are** sent.',
                '`aria-describedby` links a field to a hint, so screen readers read the hint after the label.',
                'Group long forms into short sections and ask only for what you really need. Every extra field makes people less likely to finish.',
              ],
            },
          ],
          takeaways: [
            "A `<form>` sends each control's `name` and value to the `action` URL using `method`.",
            'Every control needs a visible `<label>`; placeholders are not labels.',
            'Pick the right input `type` to get better keyboards and free validation.',
            'Browser validation helps visitors, but the server must validate again.',
          ],
          exercise: {
            title: 'Add a contact form to your profile',
            steps: [
              'Add a "Contact" section to `index.html` above the footer.',
              'Build a form with name, email, a topic `<select>` with three options, and a message `<textarea>`.',
              'Connect every label to its control with `for` and `id`, and click each label to check it focuses the field.',
              'Make name, email and message `required`, and give the message `minlength="10"`.',
              "Try to submit with an empty or invalid email and read the browser's message.",
              'Navigate the whole form with only the Tab key and Space/Enter to check it works without a mouse.',
            ],
          },
          quiz: [
            {
              question: 'How do you connect a `<label>` to an `<input id="email">`?',
              options: [
                'Give the label `name="email"`',
                'Give the label `for="email"`',
                'Put the same `class` on both',
                'Add a `placeholder` to the input',
              ],
              answer: 1,
              explain:
                "The label's `for` must match the control's `id`. Wrapping the input inside the label also works.",
            },
            {
              question: 'Why must the server still check data if the form uses `required` and `type="email"`?',
              options: [
                'Browser validation can be bypassed, so it is not a security measure.',
                'Browsers ignore validation attributes on phones.',
                'The server cannot read data that was validated.',
              ],
              answer: 0,
              explain:
                'Anyone can send a request without using your form, or turn validation off, so the receiving server must validate too.',
            },
          ],
        },
        {
          title: 'Accessibility basics',
          minutes: 25,
          summary:
            'Make your page usable for everyone, including people who use a keyboard, a screen reader or zoom, and check your profile page against a short list.',
          body: [
            {
              kind: 'p',
              text: 'Accessibility (often shortened to **a11y**) means people can use your site whatever their abilities or devices: someone who cannot use a mouse, someone using a screen reader that speaks the page aloud, someone who zooms text to 200%, someone in bright sunlight on a cheap phone. The good news: if you write semantic HTML, you already have most of it.',
            },
            { kind: 'h', text: 'Use the right element' },
            {
              kind: 'p',
              text: 'Native elements come with behavior for free. A `<button>` can be focused with Tab, activated with Enter or Space and is announced as "button". A `<div>` with a click handler has none of that. The same goes for links: if it navigates somewhere, use `<a href>`; if it does an action on the page, use `<button>`.',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<!-- Avoid: not focusable, not announced as a button -->
<div class="btn" onclick="openMenu()">Menu</div>

<!-- Prefer: keyboard and screen reader support built in -->
<button type="button" onclick="openMenu()">Menu</button>`,
            },
            { kind: 'h', text: 'Text alternatives and structure' },
            {
              kind: 'list',
              items: [
                'Give meaningful images an `alt` that says what the image communicates, not "image of".',
                'Use a logical heading outline; many screen reader users jump between headings to scan a page.',
                'Use landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`) so people can jump straight to the content.',
                'Set the page language with `<html lang="en">` so text is read with the right pronunciation.',
                'Write link text that makes sense out of context; screen readers can list all links on a page.',
              ],
            },
            { kind: 'h', text: 'Keyboard and focus' },
            {
              kind: 'p',
              text: 'Unplug your mouse (or just do not touch it) and press Tab. You should be able to reach every link, button and form field in a sensible order, and you should always see **where** the focus is. Browsers draw a focus ring by default. Never remove it without putting something just as visible in its place.',
            },
            {
              kind: 'code',
              lang: 'css',
              code: `/* Never do this on its own: keyboard users lose track of focus */
a:focus {
  outline: none;
}

/* Instead, style a clear focus indicator */
a:focus-visible,
button:focus-visible {
  outline: 3px solid #1d4ed8;
  outline-offset: 2px;
}`,
            },
            {
              kind: 'p',
              text: 'A "skip link" helps keyboard users jump past the navigation. It is the first link in the body and points to the main content.',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<body>
  <a href="#main" class="skip-link">Skip to main content</a>
  <header>...</header>
  <main id="main">...</main>
</body>`,
            },
            { kind: 'h', text: 'Color, contrast and zoom' },
            {
              kind: 'p',
              text: 'Text needs enough contrast with its background. The Web Content Accessibility Guidelines (WCAG) level AA asks for a contrast ratio of at least **4.5:1** for normal text and **3:1** for large text. Browser developer tools show the contrast ratio when you inspect a text color. Also, never use color as the only signal: an error field should have a text message, not just a red border.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'ARIA attributes (like `aria-label`) can fill gaps, but the first rule of ARIA is to use a native HTML element when one exists. Wrong ARIA is worse than no ARIA.',
            },
            {
              kind: 'p',
              text: 'Finally, try zooming your page to 200% with Ctrl/Cmd and +. Nothing should be cut off or overlap. You will make this easier later with relative units and responsive layouts.',
            },
            { kind: 'h', text: 'Testing with real tools' },
            {
              kind: 'p',
              text: 'You do not need special equipment to test accessibility. A few free checks catch most problems on a small site:',
            },
            {
              kind: 'list',
              ordered: true,
              items: [
                '**Keyboard test**: use only Tab, Shift+Tab, Enter, Space and the arrow keys for a full visit.',
                '**Automated audit**: Chrome and Edge include Lighthouse in their developer tools; its Accessibility report flags missing labels, low contrast and missing `alt` text.',
                '**Accessibility tree**: the Elements panel can show the name and role each element exposes to assistive technology.',
                '**Screen reader**: VoiceOver is built into macOS and iOS, Narrator into Windows and TalkBack into Android; NVDA is a free screen reader for Windows. Listen to your page once, even briefly.',
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Automated tools find only some problems. A page can get a perfect score and still be confusing, for example if the link text is vague or the focus order jumps around. Always combine tools with a manual keyboard pass.',
            },
            {
              kind: 'p',
              text: 'Finally, respect motion preferences. Some people get dizzy from large animations. You will learn media queries in the Layout module; this one turns animations down for anyone who asked their system for reduced motion.',
            },
            {
              kind: 'code',
              lang: 'css',
              code: `@media (prefers-reduced-motion: reduce) {
  * {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}`,
            },
          ],
          takeaways: [
            'Semantic HTML gives you keyboard and screen reader support for free.',
            'Use `<button>` for actions and `<a href>` for navigation, never a clickable `<div>`.',
            'Every interactive element must be reachable with Tab and have a visible focus indicator.',
            'Aim for at least 4.5:1 contrast for body text and never rely on color alone.',
          ],
          exercise: {
            title: 'Audit your profile page (module project)',
            steps: [
              'Add `lang="en"` (or your language) to `<html>` if it is missing, and add a skip link to `#main`.',
              'Tab through the whole page and write down any element you cannot reach or cannot see focus on; fix them.',
              'Read every `alt` text aloud: does it say what the image communicates? Rewrite any that do not.',
              'Check the heading outline: one `<h1>`, then `<h2>` sections, with no skipped levels.',
              'Zoom to 200% and check nothing is cut off. Your single-page profile is now the finished project for this module.',
            ],
          },
          quiz: [
            {
              question: 'A "Menu" control toggles a dropdown on the same page. Which element should it be?',
              options: ['`<a href="#">`', '`<div onclick>`', '`<span>` with a `role`', '`<button type="button">`'],
              answer: 3,
              explain:
                'It performs an action, so it is a button. `<button>` is focusable and keyboard-operable without extra work.',
            },
            {
              question: 'What minimum contrast ratio does WCAG level AA ask for normal-size body text?',
              options: ['2:1', '4.5:1', '10:1'],
              answer: 1,
              explain: 'Level AA asks for 4.5:1 for normal text and 3:1 for large text.',
            },
          ],
        },
      ],
    },
    // Module 2: CSS basics
    {
      lessons: [
        {
          title: 'Selectors and the cascade',
          minutes: 25,
          summary:
            'Connect a stylesheet to your page, target elements with selectors, and understand how the browser decides which rule wins.',
          body: [
            {
              kind: 'p',
              text: 'CSS (Cascading Style Sheets) controls how your HTML looks. A stylesheet is a list of **rules**. Each rule has a **selector** that picks elements and a block of **declarations** (property and value pairs) that style them. In this module you will style your profile page step by step.',
            },
            {
              kind: 'code',
              lang: 'css',
              code: `h1 {
  color: #1e293b;
  font-size: 2.5rem;
}`,
              caption: 'Selector `h1`, two declarations.',
            },
            { kind: 'h', text: 'Linking a stylesheet' },
            {
              kind: 'p',
              text: 'Put your CSS in a separate file, such as `styles.css`, next to `index.html`, and link it from the `<head>`. One stylesheet can then style every page of your site.',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<head>
  <meta charset="utf-8">
  <title>Alex Doe — Profile</title>
  <link rel="stylesheet" href="styles.css">
</head>`,
            },
            { kind: 'h', text: 'Common selectors' },
            {
              kind: 'table',
              head: ['Selector', 'Matches'],
              rows: [
                ['`p`', 'Every `<p>` element (type selector).'],
                ['`.card`', 'Every element with `class="card"`.'],
                ['`#about`', 'The element with `id="about"`.'],
                ['`nav a`', 'Any `<a>` inside a `<nav>`, at any depth (descendant).'],
                ['`ul > li`', 'An `<li>` that is a direct child of a `<ul>`.'],
                ['`a:hover`', 'A link while the pointer is over it (pseudo-class).'],
                ['`h1, h2`', 'Both `<h1>` and `<h2>` (a selector list).'],
              ],
            },
            {
              kind: 'code',
              lang: 'css',
              code: `body {
  font-family: system-ui, sans-serif;
  line-height: 1.6;
}

nav a {
  text-decoration: none;
}

nav a:hover {
  text-decoration: underline;
}

.card {
  border: 1px solid #e2e8f0;
  padding: 1rem;
}`,
            },
            { kind: 'h', text: 'The cascade: who wins?' },
            {
              kind: 'p',
              text: 'Often several rules set the same property on the same element. The browser picks a winner using the **cascade**. In simplified order it compares:',
            },
            {
              kind: 'list',
              ordered: true,
              items: [
                '**Importance**: a declaration marked `!important` beats normal ones. Avoid it; it makes styles hard to change later.',
                '**Specificity**: a more specific selector wins. An id beats a class, and a class beats a type selector.',
                '**Order**: if specificity is equal, the rule that comes **later** in the CSS wins.',
              ],
            },
            {
              kind: 'p',
              text: 'Specificity is often written as three numbers (ids, classes, types). `#about p` is (1, 0, 1); `.intro` is (0, 1, 0); `p` is (0, 0, 1). Compare from left to right.',
            },
            {
              kind: 'code',
              lang: 'css',
              code: `p { color: black; }          /* (0,0,1) */
.intro { color: navy; }      /* (0,1,0) wins over p */
p { color: green; }          /* still loses to .intro: lower specificity */`,
            },
            { kind: 'h', text: 'Inheritance' },
            {
              kind: 'p',
              text: 'Some properties, mostly text-related ones such as `color`, `font-family` and `line-height`, are **inherited**: children take the value from their parent unless something else sets it. That is why setting `font-family` on `body` changes the whole page. Box properties like `border`, `padding` and `margin` are not inherited.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'In your browser\'s developer tools, select an element and look at the Styles panel. It lists every matching rule, with losing declarations crossed out. This is the fastest way to answer "why is this not working?".',
            },
            {
              kind: 'p',
              text: 'A good habit: style mostly with classes, keep specificity low and similar, and let source order do the rest. The [Learn CSS](https://web.dev/learn/css) course on web.dev has deeper chapters on specificity and the cascade.',
            },
            { kind: 'h', text: 'More selectors worth knowing' },
            {
              kind: 'p',
              text: 'Modern CSS has selectors that save you from adding classes everywhere. You do not need to memorize them; just know they exist so you can look them up.',
            },
            {
              kind: 'code',
              lang: 'css',
              code: `/* Attribute selector */
input[type="email"] {
  font-family: monospace;
}

/* Structural pseudo-classes */
li:first-child { font-weight: 700; }
tr:nth-child(even) { background: #f1f5f9; }

/* Everything except the last card */
.card:not(:last-child) {
  margin-bottom: 1rem;
}

/* :is() groups selectors; :where() does the same with zero specificity */
:is(h1, h2, h3) a { color: inherit; }
:where(ul, ol) { padding-left: 1.25rem; }

/* Pseudo-element: generated content */
.required::after {
  content: " *";
  color: #b91c1c;
}`,
            },
            {
              kind: 'p',
              text: '`:where()` is handy for default styles because its zero specificity means any later rule can override it. `:is()` takes the specificity of its most specific argument.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Avoid styling with ids and long selector chains like `main section article p`. They raise specificity, and soon you need even stronger selectors or `!important` to override them.',
            },
          ],
          takeaways: [
            'A CSS rule is a selector plus declarations; link stylesheets with `<link rel="stylesheet">`.',
            'Type, class, id, descendant, child and pseudo-class selectors cover most needs.',
            'The cascade picks a winner by importance, then specificity, then source order.',
            'Text properties inherit from parents; box properties do not.',
          ],
          exercise: {
            title: 'Start styling your profile',
            steps: [
              'Create `styles.css` and link it from the `<head>` of `index.html`.',
              'Set a `font-family` and `line-height` on `body` and confirm the whole page changes.',
              'Add `class="card"` to each project `<article>` and give `.card` a border and padding.',
              'Style `nav a` and add a `:hover` state.',
              'Write two conflicting rules for the same element and use developer tools to see which one wins and why.',
            ],
          },
          quiz: [
            {
              question: 'Which selector has the highest specificity?',
              options: ['`p`', '`.intro p`', '`#about`', '`main section p`'],
              answer: 2,
              explain: 'One id, (1,0,0), beats any number of classes and types in these other selectors.',
            },
            {
              question: 'Two rules have the same specificity and set different colors on an element. Which wins?',
              options: [
                'The one that appears first',
                'The one that appears later',
                'Neither; the browser default is used',
              ],
              answer: 1,
              explain: 'When importance and specificity are equal, the later declaration in source order wins.',
            },
          ],
        },
        {
          title: 'The box model',
          minutes: 25,
          summary:
            'Every element is a box. Learn how content, padding, border and margin add up, and why `box-sizing: border-box` makes sizing predictable.',
          body: [
            {
              kind: 'p',
              text: 'To the browser, every element is a rectangular box. Understanding how that box is sized and spaced explains most "why is this too wide?" and "where does this gap come from?" questions. Open developer tools and select any element: the box model diagram in the Computed panel shows exactly what this lesson describes.',
            },
            { kind: 'h', text: 'Four layers' },
            {
              kind: 'list',
              items: [
                '**Content**: the text or image itself, sized by `width` and `height`.',
                '**Padding**: space inside the box, between the content and the border. It shows the background color.',
                '**Border**: a line around the padding.',
                '**Margin**: space outside the border that pushes other boxes away. It is always transparent.',
              ],
            },
            {
              kind: 'code',
              lang: 'css',
              code: `.card {
  width: 300px;
  padding: 16px;
  border: 2px solid #cbd5e1;
  margin: 24px 0;
}`,
            },
            {
              kind: 'p',
              text: 'With default settings, `width` sets only the content. The visible box above is 300 + 16 + 16 + 2 + 2 = **336px** wide. That surprises almost everyone.',
            },
            { kind: 'h', text: 'box-sizing: border-box' },
            {
              kind: 'p',
              text: 'Setting `box-sizing: border-box` makes `width` and `height` include padding and border. A 300px card stays 300px, and the content area shrinks to fit. Most projects apply it to everything at the top of the stylesheet:',
            },
            {
              kind: 'code',
              lang: 'css',
              code: `*,
*::before,
*::after {
  box-sizing: border-box;
}`,
            },
            { kind: 'h', text: 'Shorthands and logical properties' },
            {
              kind: 'p',
              text: '`padding` and `margin` accept one to four values, going clockwise from the top.',
            },
            {
              kind: 'table',
              head: ['Value', 'Means'],
              rows: [
                ['`padding: 16px`', 'All four sides 16px.'],
                ['`padding: 8px 16px`', 'Top and bottom 8px, left and right 16px.'],
                ['`padding: 8px 16px 24px`', 'Top 8px, sides 16px, bottom 24px.'],
                ['`padding: 1px 2px 3px 4px`', 'Top, right, bottom, left.'],
              ],
            },
            {
              kind: 'p',
              text: 'Modern CSS also has **logical** properties such as `padding-inline` (left and right in English) and `margin-block` (top and bottom). They adapt automatically to right-to-left languages.',
            },
            { kind: 'h', text: 'Block, inline and margin collapse' },
            {
              kind: 'p',
              text: 'Elements like `<p>`, `<h1>`, `<section>` and `<div>` are **block** boxes: they start on a new line and fill the available width. Elements like `<a>`, `<strong>` and `<span>` are **inline**: they flow inside text, and `width`, `height` and vertical margins do not apply to them. You can change this with `display: block`, `display: inline` or `display: inline-block`.',
            },
            {
              kind: 'p',
              text: 'One quirk: when two vertical margins of block elements touch, they **collapse** into one, using the larger value. A paragraph with `margin-bottom: 24px` followed by one with `margin-top: 16px` leaves a 24px gap, not 40px.',
            },
            {
              kind: 'code',
              lang: 'css',
              code: `.container {
  max-width: 60rem;
  margin-inline: auto; /* centers a block horizontally */
  padding-inline: 1rem;
}`,
              caption: 'A centered, readable page container.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Prefer `max-width` over `width` for containers. A `max-width` lets the box shrink on small screens instead of overflowing.',
            },
            { kind: 'h', text: 'Overflow, aspect ratio and a debugging trick' },
            {
              kind: 'p',
              text: 'Sometimes content is bigger than its box: a long URL, a wide table, an image without size limits. The `overflow` property decides what happens.',
            },
            {
              kind: 'table',
              head: ['Value', 'Effect'],
              rows: [
                ['`visible` (default)', 'Content spills out of the box and may overlap other things.'],
                ['`hidden`', 'Extra content is cut off.'],
                ['`auto`', 'Scrollbars appear only when needed. Good for wide tables and code.'],
              ],
            },
            {
              kind: 'code',
              lang: 'css',
              code: `.table-wrapper {
  overflow-x: auto;
}

.avatar {
  width: 8rem;
  aspect-ratio: 1;      /* always a square */
  border-radius: 50%;
  object-fit: cover;    /* crop the photo instead of stretching it */
}

p {
  overflow-wrap: break-word; /* long words and URLs wrap instead of overflowing */
}

/* Temporary debugging: see every box on the page */
* {
  outline: 1px solid rgb(255 0 0 / 0.4);
}`,
            },
            {
              kind: 'p',
              text: 'The last rule is a classic trick. An `outline` is drawn outside the border and does not take up space, so unlike `border` it does not change the layout while you look. Remove it when you are done.',
            },
          ],
          takeaways: [
            'Every element is a box of content, padding, border and margin.',
            'By default `width` covers only the content; `box-sizing: border-box` includes padding and border.',
            'Block boxes stack and fill the width; inline boxes flow with text.',
            'Vertical margins between blocks collapse to the larger value.',
            '`margin-inline: auto` with a `max-width` centers a container.',
          ],
          exercise: {
            title: 'Space out your profile',
            steps: [
              'Add the `border-box` reset at the top of `styles.css`.',
              'Wrap the page content in `<div class="container">` (or style `main` directly) with `max-width: 60rem` and `margin-inline: auto`.',
              'Give `.card` padding and a bottom margin; check the size in the developer tools box model diagram.',
              'Turn the nav links into `inline-block` and give them padding so they are easier to tap.',
              'Find a place where margins collapse on your page and confirm it in developer tools.',
            ],
          },
          quiz: [
            {
              question:
                'With the default `box-sizing`, how wide is a box with `width: 200px; padding: 10px; border: 5px solid`?',
              options: ['200px', '220px', '230px', '215px'],
              answer: 2,
              explain: '200 content + 10 + 10 padding + 5 + 5 border = 230px. With `border-box` it would be 200px.',
            },
            {
              question:
                'Paragraph A has `margin-bottom: 30px`, paragraph B below it has `margin-top: 20px`. What is the gap?',
              options: ['30px', '50px', '20px'],
              answer: 0,
              explain: 'Adjacent vertical margins collapse into one, using the larger of the two values.',
            },
          ],
        },
        {
          title: 'Typography and color',
          minutes: 25,
          summary:
            'Make text readable and pleasant with font stacks, relative units, line length and a small, consistent color palette stored in custom properties.',
          body: [
            {
              kind: 'p',
              text: 'Most of a website is text, so good typography is most of good design. In this lesson you will choose fonts, set sizes with relative units, and build a small color palette with CSS custom properties so your profile looks consistent and is easy to change.',
            },
            { kind: 'h', text: 'Fonts and font stacks' },
            {
              kind: 'p',
              text: "`font-family` takes a list of fonts. The browser uses the first one it has. Always end with a generic family such as `sans-serif` or `serif`. `system-ui` uses the operating system's interface font, which looks native and loads instantly.",
            },
            {
              kind: 'code',
              lang: 'css',
              code: `body {
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}

h1,
h2,
h3 {
  font-family: Georgia, "Times New Roman", serif;
  font-weight: 700;
}`,
            },
            {
              kind: 'p',
              text: 'You can also load a web font file with `@font-face` or from a font service. Each extra font file adds download time, so two families (or one) is usually plenty.',
            },
            { kind: 'h', text: 'Sizes and spacing' },
            {
              kind: 'table',
              head: ['Unit', 'Relative to', 'Typical use'],
              rows: [
                ['`px`', 'A fixed CSS pixel', 'Borders, small fixed details.'],
                ['`rem`', 'The root (`html`) font size, 16px by default', 'Font sizes and spacing.'],
                ['`em`', "The current element's font size", 'Padding that should grow with the text.'],
                ['`ch`', 'The width of the "0" character', 'Limiting line length.'],
              ],
            },
            {
              kind: 'p',
              text: "Use `rem` for font sizes so the text respects the visitor's browser font setting. Keep body text around `1rem` to `1.125rem`, set `line-height` around 1.5 to 1.7, and keep lines from getting too long: roughly 60 to 75 characters is comfortable to read.",
            },
            {
              kind: 'code',
              lang: 'css',
              code: `body {
  font-size: 1.0625rem;
  line-height: 1.6;
}

h1 {
  font-size: clamp(2rem, 5vw, 3.25rem);
  line-height: 1.1;
}

p {
  max-width: 65ch;
}`,
              caption: '`clamp(min, preferred, max)` lets the heading grow with the screen within limits.',
            },
            { kind: 'h', text: 'Color and custom properties' },
            {
              kind: 'p',
              text: 'CSS accepts colors as names (`teal`), hex (`#0f766e`), `rgb()` and `hsl()`. Modern browsers also support `oklch()`, which makes lighter and darker shades of a color look evenly spaced. Whatever format you pick, keep the palette small: a text color, a background, one accent color, and a muted gray.',
            },
            {
              kind: 'p',
              text: 'Store the palette in **custom properties** (also called CSS variables). They are declared with two dashes and read with `var()`. Change one value and the whole site updates.',
            },
            {
              kind: 'code',
              lang: 'css',
              code: `:root {
  --color-text: #1e293b;
  --color-muted: #64748b;
  --color-bg: #f8fafc;
  --color-accent: #0f766e;
  --radius: 0.5rem;
}

body {
  color: var(--color-text);
  background: var(--color-bg);
}

a {
  color: var(--color-accent);
}

.card {
  border-radius: var(--radius);
  background: white;
}

.card p {
  color: var(--color-muted);
}`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Check contrast after choosing colors. Light gray text on white often fails the 4.5:1 minimum you met in the accessibility lesson. Developer tools show the ratio when you inspect a color.',
            },
            {
              kind: 'p',
              text: 'You can even support dark mode by redefining the variables inside `@media (prefers-color-scheme: dark) { :root { ... } }`. Because every rule uses the variables, nothing else has to change.',
            },
            { kind: 'h', text: 'Loading your own font' },
            {
              kind: 'p',
              text: "If you want a font that is not installed on visitors' devices, host the font file with your site. Use the WOFF2 format, which is compressed and supported by all current browsers. Check the font's license allows web use; many good fonts are free and open source.",
            },
            {
              kind: 'code',
              lang: 'css',
              code: `@font-face {
  font-family: "Inter";
  src: url("../fonts/inter-variable.woff2") format("woff2");
  font-weight: 100 900; /* a variable font covers a whole range */
  font-display: swap;   /* show fallback text while the font loads */
}

body {
  font-family: "Inter", system-ui, sans-serif;
}

.eyebrow {
  font-size: 0.8rem;
  text-transform: uppercase;
  letter-spacing: 0.08em; /* uppercase text reads better with a little extra spacing */
  font-weight: 600;
}`,
            },
            {
              kind: 'list',
              items: [
                '`font-display: swap` avoids invisible text while the font downloads.',
                'Font weights go from 100 (thin) to 900 (black); 400 is normal and 700 is bold.',
                'Use a few sizes consistently, for example body, small, and three heading sizes, instead of a new size for every element.',
                'Hierarchy can come from weight, color and spacing as well as size.',
              ],
            },
          ],
          takeaways: [
            'End every font stack with a generic family; `system-ui` is fast and looks native.',
            'Use `rem` for font sizes, a line height around 1.5–1.7 and lines of about 60–75 characters.',
            '`clamp()` creates sizes that scale with the screen within limits.',
            'Keep a small palette in custom properties on `:root` and read them with `var()`.',
          ],
          exercise: {
            title: 'Finish styling your profile (module project)',
            steps: [
              'Define at least four color custom properties and a radius on `:root`.',
              'Replace every hard-coded color in `styles.css` with a `var()`.',
              'Set body and heading fonts, a `line-height`, and use `clamp()` for the `<h1>` size.',
              'Limit paragraph width with `max-width: 65ch`.',
              'Check the contrast of your text and muted colors in developer tools and adjust any below 4.5:1.',
              'Optional: add a dark mode with `prefers-color-scheme`. Your styled profile is the project for this module.',
            ],
          },
          quiz: [
            {
              question: 'Why is `rem` usually better than `px` for font sizes?',
              options: [
                'It loads faster.',
                "It scales with the visitor's preferred browser font size.",
                'It is required for web fonts.',
              ],
              answer: 1,
              explain: "`rem` is relative to the root font size, which follows the user's browser setting.",
            },
            {
              question: 'How do you read a custom property named `--color-accent`?',
              options: [
                '`color: $color-accent;`',
                '`color: --color-accent;`',
                '`color: var(--color-accent);`',
                '`color: @color-accent;`',
              ],
              answer: 2,
              explain: 'Custom properties are read with the `var()` function.',
            },
          ],
        },
      ],
    },
    // Module 3: Layout
    {
      lessons: [
        {
          title: 'Flexbox',
          minutes: 30,
          summary:
            'Lay out items in a row or column, space them out and align them with Flexbox, then use it for your site header and project cards.',
          body: [
            {
              kind: 'p',
              text: 'Flexbox is a layout system for arranging items along **one direction**: a row or a column. It is perfect for navigation bars, toolbars, rows of buttons, and centering something inside a box. In this module your single profile page grows into a three-page site, and Flexbox handles the header.',
            },
            { kind: 'h', text: 'Container and items' },
            {
              kind: 'p',
              text: 'Set `display: flex` on a parent and its direct children become **flex items**. By default they sit in a row, from left to right, and stretch to the same height.',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<header class="site-header">
  <a class="logo" href="index.html">Alex Doe</a>
  <nav>
    <ul class="nav-list">
      <li><a href="index.html">Home</a></li>
      <li><a href="projects.html">Projects</a></li>
      <li><a href="contact.html">Contact</a></li>
    </ul>
  </nav>
</header>`,
            },
            {
              kind: 'code',
              lang: 'css',
              code: `.site-header {
  display: flex;
  justify-content: space-between; /* logo left, nav right */
  align-items: center;            /* vertically centered */
  gap: 1rem;
  padding: 1rem;
}

.nav-list {
  display: flex;
  gap: 1.5rem;
  list-style: none;
  margin: 0;
  padding: 0;
}`,
            },
            { kind: 'h', text: 'Main axis and cross axis' },
            {
              kind: 'p',
              text: '`flex-direction` sets the **main axis**: `row` (the default) or `column`. The **cross axis** runs perpendicular to it. Two properties align items along them:',
            },
            {
              kind: 'table',
              head: ['Property', 'Axis', 'Common values'],
              rows: [
                ['`justify-content`', 'Main', '`flex-start`, `center`, `flex-end`, `space-between`, `space-around`'],
                ['`align-items`', 'Cross', '`stretch` (default), `flex-start`, `center`, `flex-end`, `baseline`'],
                ['`gap`', 'Both', 'Space between items, e.g. `1rem`'],
                ['`flex-wrap`', 'Main', '`nowrap` (default) or `wrap` to allow new lines'],
              ],
            },
            {
              kind: 'p',
              text: 'When `flex-direction` is `column`, the axes swap: `justify-content` now works vertically and `align-items` horizontally. The classic "center anything" recipe is just three lines:',
            },
            {
              kind: 'code',
              lang: 'css',
              code: `.center {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 50vh;
}`,
            },
            { kind: 'h', text: 'Growing, shrinking and wrapping' },
            {
              kind: 'p',
              text: 'The `flex` shorthand on an item controls how it shares space: `flex: <grow> <shrink> <basis>`. The basis is the starting size; grow and shrink say how much of the leftover (or missing) space the item takes.',
            },
            {
              kind: 'code',
              lang: 'css',
              code: `.cards {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
}

.cards > .card {
  flex: 1 1 16rem; /* start at 16rem, grow to fill, shrink if needed */
}`,
              caption: 'Cards that sit side by side and wrap onto new lines on narrow screens.',
            },
            {
              kind: 'list',
              items: [
                '`flex: 1` makes items share space equally.',
                '`flex: none` keeps an item at its natural size.',
                '`margin-left: auto` on one item pushes it, and everything after it, to the far end.',
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Practice the alignment properties with [Flexbox Froggy](https://flexboxfroggy.com/), a short browser game where you position frogs with Flexbox rules.',
            },
            { kind: 'h', text: 'Three patterns you will use again and again' },
            {
              kind: 'p',
              text: 'Most real-world Flexbox code is one of a few patterns. Here are three, ready to copy.',
            },
            {
              kind: 'code',
              lang: 'css',
              code: `/* 1. Footer at the bottom, even on short pages */
body {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}
main {
  flex: 1; /* main takes all spare height, pushing the footer down */
}

/* 2. Media object: image beside text */
.media {
  display: flex;
  gap: 1rem;
  align-items: flex-start;
}
.media img {
  flex: none;
  width: 4rem;
}

/* 3. One item pushed to the end */
.toolbar {
  display: flex;
  gap: 0.5rem;
}
.toolbar .logout {
  margin-left: auto;
}`,
            },
            {
              kind: 'p',
              text: 'Individual items can break from the group with `align-self`, for example `align-self: flex-end` on one button. There is also an `order` property that changes the visual order of items.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Avoid using `order` or `flex-direction: row-reverse` to rearrange meaningful content. Keyboard focus and screen readers still follow the HTML order, so the page becomes confusing. Change the HTML order instead.',
            },
          ],
          takeaways: [
            '`display: flex` turns direct children into flex items laid out in one direction.',
            '`justify-content` aligns along the main axis, `align-items` along the cross axis.',
            '`gap` adds space between items without margins.',
            '`flex: 1 1 16rem` with `flex-wrap: wrap` makes cards that wrap on small screens.',
          ],
          exercise: {
            title: 'Build the shared site header',
            steps: [
              'Create `projects.html` and `contact.html` by copying `index.html`, then change their `<h1>` and content.',
              'Replace the old nav in all three pages with the header markup from this lesson.',
              'Style `.site-header` and `.nav-list` with Flexbox so the name sits left and links sit right.',
              'On `projects.html`, put at least four `.card` articles in a `.cards` container that wraps.',
              'Finish all levels of Flexbox Froggy you can, then come back and try `margin-left: auto` in your header.',
            ],
          },
          quiz: [
            {
              question: 'In a row flex container, which property centers items vertically?',
              options: [
                '`justify-content: center`',
                '`align-items: center`',
                '`text-align: center`',
                '`vertical-align: middle`',
              ],
              answer: 1,
              explain: 'In a row, the vertical direction is the cross axis, which `align-items` controls.',
            },
            {
              question: 'What does `flex-wrap: wrap` do?',
              options: [
                'Lets items move onto new lines when they do not fit.',
                'Wraps text inside each item.',
                'Makes all items the same width.',
              ],
              answer: 0,
              explain: 'By default flex items squeeze onto one line; `wrap` lets them flow onto additional lines.',
            },
          ],
        },
        {
          title: 'Grid',
          minutes: 30,
          summary:
            'Use CSS Grid to place content in rows and columns at once, build a responsive card grid without media queries, and lay out a whole page.',
          body: [
            {
              kind: 'p',
              text: 'Flexbox works in one direction. **CSS Grid** works in two: rows and columns at the same time. Use Grid when you think of the layout as a table-like structure, such as a gallery of cards or a page with header, sidebar, main area and footer.',
            },
            { kind: 'h', text: 'Defining tracks' },
            {
              kind: 'p',
              text: 'Set `display: grid` on a container and describe its columns with `grid-template-columns`. The `fr` unit means "a fraction of the free space". Items fill the cells in order, creating new rows as needed.',
            },
            {
              kind: 'code',
              lang: 'css',
              code: `.gallery {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr; /* same as repeat(3, 1fr) */
  gap: 1rem;
}`,
            },
            {
              kind: 'table',
              head: ['Value', 'Result'],
              rows: [
                ['`200px 1fr`', 'A fixed 200px column, then one that takes the rest.'],
                ['`repeat(4, 1fr)`', 'Four equal columns.'],
                ['`2fr 1fr`', 'The first column is twice as wide as the second.'],
                ['`minmax(12rem, 1fr)`', 'At least 12rem, at most one share of the space.'],
              ],
            },
            { kind: 'h', text: 'A responsive grid in one line' },
            {
              kind: 'p',
              text: 'Combine `repeat()`, `auto-fit` and `minmax()` and the browser decides how many columns fit. Each card is at least 16rem wide; when there is room, a new column appears; on a phone, they stack into one column. No media queries needed.',
            },
            {
              kind: 'code',
              lang: 'css',
              code: `.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
  gap: 1.5rem;
}`,
              caption: 'Replace the Flexbox `.cards` rules from the last lesson with this.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'If the minimum (16rem here) is wider than a very small screen, cards will overflow. A safer version is `minmax(min(16rem, 100%), 1fr)`.',
            },
            { kind: 'h', text: 'Placing items and naming areas' },
            {
              kind: 'p',
              text: 'Items can span several tracks. Grid lines are numbered from 1, and `-1` means the last line.',
            },
            {
              kind: 'code',
              lang: 'css',
              code: `.card.featured {
  grid-column: 1 / -1; /* span the full width */
}

.photo-wide {
  grid-column: span 2;
}`,
            },
            {
              kind: 'p',
              text: 'For whole-page layouts, `grid-template-areas` lets you draw the layout with names. Each string is a row; each word is a cell.',
            },
            {
              kind: 'code',
              lang: 'css',
              code: `.page {
  display: grid;
  grid-template-columns: 14rem 1fr;
  grid-template-areas:
    "header header"
    "sidebar main"
    "footer footer";
  min-height: 100vh;
  gap: 1rem;
}

.page > header { grid-area: header; }
.page > aside  { grid-area: sidebar; }
.page > main   { grid-area: main; }
.page > footer { grid-area: footer; }`,
            },
            { kind: 'h', text: 'Grid or Flexbox?' },
            {
              kind: 'list',
              items: [
                'Content-out, one direction (a nav bar, a row of tags, centering): **Flexbox**.',
                'Layout-in, two directions (a card gallery, a page skeleton, a form with aligned labels): **Grid**.',
                'They mix well: a Grid page whose header uses Flexbox is completely normal.',
              ],
            },
            {
              kind: 'p',
              text: 'Developer tools in Chrome, Edge and Firefox have a Grid overlay that draws the lines and area names on the page. Turn it on whenever a grid surprises you. The Grid chapter of [Learn CSS](https://web.dev/learn/css) goes further into alignment and implicit tracks.',
            },
            { kind: 'h', text: 'Aligning items and implicit rows' },
            {
              kind: 'p',
              text: 'Grid uses the same alignment ideas as Flexbox. `justify-items` aligns content horizontally inside each cell, `align-items` vertically, and `place-items` sets both at once. That gives you another way to center anything:',
            },
            {
              kind: 'code',
              lang: 'css',
              code: `.hero {
  display: grid;
  place-items: center;
  min-height: 60vh;
}

.gallery {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
  grid-auto-rows: 10rem; /* every new row is 10rem tall */
  gap: 0.5rem;
}

.gallery img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}`,
            },
            {
              kind: 'p',
              text: 'Rows you did not define with `grid-template-rows` are created automatically; they are called **implicit** tracks, and `grid-auto-rows` sets their size. Note the difference between `auto-fill` and `auto-fit`: with few items, `auto-fill` keeps empty column slots, while `auto-fit` collapses them so items stretch to fill the row.',
            },
            {
              kind: 'p',
              text: 'When cards in a row have titles of different lengths, `subgrid` lets their inner parts line up across cards. It is supported in current versions of all major browsers and is a good next topic once the basics feel natural.',
            },
          ],
          takeaways: [
            'Grid lays out in rows and columns at once; Flexbox in one direction.',
            'The `fr` unit shares free space; `repeat()` and `minmax()` keep definitions short.',
            '`repeat(auto-fit, minmax(16rem, 1fr))` makes a responsive grid without media queries.',
            '`grid-template-areas` describes a page layout with readable names.',
          ],
          exercise: {
            title: 'Grid your projects page',
            steps: [
              'Change `.cards` on `projects.html` to the `auto-fit` grid from this lesson.',
              'Mark one project as `.featured` and make it span the full width.',
              'Resize the browser window from wide to narrow and watch the column count change.',
              'Turn on the Grid overlay in developer tools and look at the line numbers.',
              'On `contact.html`, try a two-column grid with the form on one side and your details on the other.',
            ],
          },
          quiz: [
            {
              question: 'What does `grid-template-columns: 2fr 1fr` produce?',
              options: [
                'Two columns of 2px and 1px',
                'Two columns, the first twice as wide as the second',
                'Three equal columns',
              ],
              answer: 1,
              explain: '`fr` divides the free space; 2fr gets two shares and 1fr gets one.',
            },
            {
              question: 'Which declaration makes an item span from the first to the last column line?',
              options: ['`grid-column: 1 / -1`', '`grid-row: span all`', '`width: 100%`', '`grid-area: full`'],
              answer: 0,
              explain: 'Line `-1` is the last grid line, so `1 / -1` covers every column.',
            },
          ],
        },
        {
          title: 'Responsive design and media queries',
          minutes: 30,
          summary:
            'Design mobile first, adapt layouts with media queries, keep images flexible, and finish a three-page responsive site.',
          body: [
            {
              kind: 'p',
              text: 'Your site will be opened on phones, tablets, laptops and big monitors. **Responsive design** means one set of HTML and CSS that adapts to all of them. You already have two of the main tools: flexible units and Grid with `auto-fit`. This lesson adds media queries and flexible images.',
            },
            { kind: 'h', text: 'Start with the viewport tag' },
            {
              kind: 'p',
              text: 'Without this tag in the `<head>`, phones pretend to be a wide desktop screen and zoom out, making text tiny. You added it in the first lesson; make sure every page has it.',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<meta name="viewport" content="width=device-width, initial-scale=1">`,
            },
            { kind: 'h', text: 'Mobile first' },
            {
              kind: 'p',
              text: 'Write your base styles for small screens, where content usually stacks in one column. Then add **media queries** that adjust the layout when there is more space. Mobile-first CSS tends to be shorter, because a single column is the simplest layout.',
            },
            {
              kind: 'code',
              lang: 'css',
              code: `/* Base: small screens */
.site-header {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
}

/* From 40rem (640px at the default font size) and wider */
@media (min-width: 40rem) {
  .site-header {
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
  }
}`,
            },
            {
              kind: 'p',
              text: 'Choose breakpoints where **your content** starts to look wrong, not for specific devices. Narrow the browser slowly and add a query when the layout breaks. Using `rem` in media queries means the layout also adapts when the visitor enlarges their default font.',
            },
            {
              kind: 'table',
              head: ['Query', 'Matches when'],
              rows: [
                ['`(min-width: 40rem)`', 'The viewport is at least 40rem wide.'],
                ['`(max-width: 39.99rem)`', 'The viewport is narrower than 40rem.'],
                ['`(prefers-color-scheme: dark)`', 'The user chose a dark theme in their system.'],
                ['`(prefers-reduced-motion: reduce)`', 'The user asked for less animation.'],
                ['`(hover: hover)`', 'The main input device can hover (a mouse, not a finger).'],
              ],
            },
            { kind: 'h', text: 'Flexible images and media' },
            {
              kind: 'p',
              text: 'An image wider than its container will overflow on small screens. This small rule fixes it everywhere. Keep the `width` and `height` attributes in your HTML; with `height: auto` the browser still uses them to reserve the right aspect ratio.',
            },
            {
              kind: 'code',
              lang: 'css',
              code: `img,
video {
  max-width: 100%;
  height: auto;
  display: block;
}`,
            },
            {
              kind: 'p',
              text: 'For photos, `srcset` lets the browser download a smaller file on small screens:',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<img
  src="images/alex-800.jpg"
  srcset="images/alex-400.jpg 400w, images/alex-800.jpg 800w, images/alex-1600.jpg 1600w"
  sizes="(min-width: 40rem) 50vw, 100vw"
  alt="Alex hiking on a mountain trail"
  width="800" height="533">`,
            },
            { kind: 'h', text: 'Putting it together' },
            {
              kind: 'list',
              items: [
                'Use `max-width` containers and `rem`/`%` instead of fixed pixel widths.',
                'Let Grid `auto-fit` handle card galleries; save media queries for real layout changes.',
                'Make tap targets at least about 44 by 44 CSS pixels with padding.',
                "Test in developer tools' device mode, and on a real phone when you can.",
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Container queries (`@container`) let a component respond to the width of its own container instead of the whole screen. They are supported in all current major browsers and are worth exploring once media queries feel comfortable.',
            },
            { kind: 'h', text: 'Fluid sizes with min(), max() and clamp()' },
            {
              kind: 'p',
              text: 'Media queries change things at fixed points. CSS math functions make values change **smoothly** with the screen, which often means you need fewer breakpoints.',
            },
            {
              kind: 'code',
              lang: 'css',
              code: `.container {
  width: min(100% - 2rem, 60rem); /* never wider than 60rem, always 1rem margin per side */
  margin-inline: auto;
}

section {
  padding-block: clamp(2rem, 6vw, 5rem); /* more breathing room on big screens */
}

.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr));
  gap: clamp(1rem, 2vw, 2rem);
}`,
            },
            {
              kind: 'list',
              items: [
                '`min(a, b)` uses the smaller value; good for "as wide as possible, but no wider than".',
                '`max(a, b)` uses the larger value; good for minimum sizes.',
                '`clamp(min, preferred, max)` keeps a fluid value within limits.',
                "Avoid sizing text with `vw` alone: it stops responding to the visitor's zoom. Combining it with `rem` inside `clamp()` keeps zoom working.",
              ],
            },
            {
              kind: 'p',
              text: 'A good responsive workflow: build the phone layout, widen the window slowly, and every time something looks stretched or cramped, ask whether a fluid value can fix it before you reach for a new media query.',
            },
          ],
          takeaways: [
            'Every page needs the viewport meta tag.',
            'Write mobile-first base styles, then add `min-width` media queries as space grows.',
            'Pick breakpoints where your content breaks, and write them in `rem`.',
            '`max-width: 100%; height: auto` keeps images inside their containers.',
          ],
          exercise: {
            title: 'Make your three-page site responsive (module project)',
            steps: [
              'Check that `index.html`, `projects.html` and `contact.html` all have the viewport tag and share `styles.css`.',
              'Rewrite the header styles mobile first: stacked by default, a row from `40rem` up.',
              'Add the flexible image rule and confirm no image overflows at 320px wide.',
              "Use developer tools' device mode to test at 360px, 768px and 1280px; fix anything that breaks.",
              'Add a `prefers-reduced-motion` query that turns off any transitions you used.',
              'Your three-page responsive site is now the project for this module.',
            ],
          },
          quiz: [
            {
              question: 'In a mobile-first stylesheet, which media query do you mostly write?',
              options: ['`@media (max-width: ...)`', '`@media (min-width: ...)`', '`@media print`'],
              answer: 1,
              explain:
                'Base styles target small screens, and `min-width` queries add changes as the screen gets wider.',
            },
            {
              question: 'How should you pick breakpoints?',
              options: [
                'Use the exact widths of the most popular phones.',
                'Always use 768px and 1024px.',
                'Add one only where your content starts to look wrong.',
                'Avoid breakpoints entirely.',
              ],
              answer: 2,
              explain:
                'Devices change constantly; content-based breakpoints keep working on screens you have never tested.',
            },
          ],
        },
      ],
    },
    // Module 4: Publishing
    {
      lessons: [
        {
          title: 'Files and folders',
          minutes: 20,
          summary:
            'Organize your site so it works the same on your computer and on a web server: folder structure, file names and relative paths.',
          body: [
            {
              kind: 'p',
              text: 'Before putting your site online, tidy it up. A web server simply hands out the files in a folder, so the way you organize files and write paths decides whether links and images work once the site is live.',
            },
            { kind: 'h', text: 'A clear structure' },
            {
              kind: 'code',
              lang: 'bash',
              code: `my-profile/
├── index.html
├── projects.html
├── contact.html
├── css/
│   └── styles.css
├── images/
│   ├── alex-400.jpg
│   └── alex-800.jpg
└── favicon.svg`,
            },
            {
              kind: 'list',
              items: [
                "`index.html` is special: when a visitor opens a folder URL like `example.com/`, the server sends that folder's `index.html`.",
                'Group files by type in folders such as `css/` and `images/`.',
                'Use lowercase letters, digits and hyphens in names: `contact-me.html`, not `Contact Me.HTML`.',
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Your own computer may treat `Photo.jpg` and `photo.jpg` as the same file, but most web servers do not. A wrong letter case is one of the most common reasons images work locally and break online.',
            },
            { kind: 'h', text: 'Relative and absolute paths' },
            {
              kind: 'p',
              text: 'A **relative path** is resolved from the location of the current file. It works the same on your laptop and on any host, which is why you should use it for your own files.',
            },
            {
              kind: 'table',
              head: ['Path (written in index.html)', 'Points to'],
              rows: [
                ['`projects.html`', 'A file in the same folder.'],
                ['`css/styles.css`', 'A file inside the `css` folder.'],
                ['`../index.html`', 'A file one folder up (from inside a subfolder).'],
                [
                  '`/css/styles.css`',
                  'Root-relative: from the top of the site. Does not work when you open the file directly from disk.',
                ],
                ['`https://web.dev/learn/css`', 'Absolute URL: another website.'],
              ],
            },
            {
              kind: 'p',
              text: 'After moving `styles.css` into a `css/` folder, update the link on every page:',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<link rel="stylesheet" href="css/styles.css">
<link rel="icon" href="favicon.svg" type="image/svg+xml">`,
            },
            { kind: 'h', text: 'Use a code editor and a local server' },
            {
              kind: 'p',
              text: 'A code editor with a file tree (for example VS Code, which is free) makes it easy to see and rename files. Opening files directly from disk works for plain HTML and CSS, but a small local web server behaves more like real hosting. If you have Python or Node.js installed, either of these serves the current folder:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `# With Python 3
cd my-profile
python3 -m http.server 8000

# Or with Node.js
npx serve .`,
              caption: 'Then open the address the command prints, such as http://localhost:8000.',
            },
            { kind: 'h', text: 'A pre-launch checklist' },
            {
              kind: 'list',
              ordered: true,
              items: [
                'Every page has a unique, descriptive `<title>` and a `<meta name="description">`.',
                'Every internal link and image loads when served from a local server.',
                'Images are compressed and no larger than they are displayed (a few hundred KB at most for photos).',
                'No personal information you do not want public, such as a home address.',
              ],
            },
            {
              kind: 'p',
              text: 'Finally, consider tracking your folder with Git. It is not required for static hosting, but several free hosts can publish automatically whenever you push changes, as you will see in the next lesson.',
            },
            { kind: 'h', text: 'A favicon and a 404 page' },
            {
              kind: 'p',
              text: 'Two small files make a site feel finished. A **favicon** is the little icon in the browser tab. An SVG favicon is a single small file that stays sharp at any size:',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<!-- favicon.svg -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="8" fill="#0f766e"/>
  <text x="16" y="22" font-size="16" text-anchor="middle" fill="white" font-family="sans-serif">A</text>
</svg>`,
            },
            {
              kind: 'p',
              text: "A **404 page** is shown when someone opens an address that does not exist, for example after a typo. Many static hosts, including the ones in the next lesson, show a file named `404.html` from the root of your site if you provide one; check your host's documentation for the exact rule. Keep it friendly: say the page was not found and link back to the home page.",
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<main class="container">
  <h1>Page not found</h1>
  <p>Sorry, that page does not exist. It may have moved.</p>
  <p><a href="/">Go to the home page</a></p>
</main>`,
              caption: '404.html — a root-relative link works here because the page can be shown at any path.',
            },
          ],
          takeaways: [
            'A server sends `index.html` when someone opens a folder URL.',
            'Use lowercase, hyphenated file names, and match letter case exactly in paths.',
            'Use relative paths for your own files so they work everywhere.',
            'Test with a local server before publishing.',
          ],
          exercise: {
            title: 'Prepare your site for launch',
            steps: [
              'Move `styles.css` into a `css/` folder and images into an `images/` folder; update every path.',
              'Rename any file with spaces or capital letters and fix the references.',
              'Add a unique `<title>` and `<meta name="description">` to each page.',
              'Run a local server and click every link and check every image on all three pages.',
              'Compress large photos with any image tool and confirm they still look sharp.',
            ],
          },
          quiz: [
            {
              question: 'A visitor opens `https://example.com/`. Which file does the server usually send?',
              options: ['`home.html`', '`index.html`', '`main.html`', 'A list of all files'],
              answer: 1,
              explain: 'Web servers serve `index.html` by default when a folder URL is requested.',
            },
            {
              question:
                'Your image works on your laptop but not online. The HTML says `images/Logo.png`; the file is `logo.png`. Why?',
              options: [
                'PNG files are not allowed online.',
                'Most web servers treat file names as case-sensitive.',
                'Images need an absolute URL online.',
              ],
              answer: 1,
              explain: 'On most servers `Logo.png` and `logo.png` are different files, so the path must match exactly.',
            },
          ],
        },
        {
          title: 'Free hosting',
          minutes: 25,
          summary:
            'Understand what static hosting is and how free services such as GitHub Pages, Netlify and Cloudflare Pages put your folder of files on the internet.',
          body: [
            {
              kind: 'p',
              text: "Your site is **static**: a folder of HTML, CSS and image files that are the same for every visitor. Static sites are the easiest and cheapest kind to host. Several reputable services host them for free, with HTTPS included. This lesson explains how they work in general so you can follow any provider's current instructions with confidence.",
            },
            { kind: 'h', text: 'What a static host does' },
            {
              kind: 'p',
              text: 'A static host stores your files on its servers (often copied to many locations around the world, called a CDN) and answers requests for them. When someone visits `your-site.example/projects.html`, the host sends back your `projects.html`. There is no database and no code running on the server, which makes these sites fast and hard to break.',
            },
            { kind: 'h', text: 'Popular free options' },
            {
              kind: 'table',
              head: ['Service', 'How you usually publish', 'Notes'],
              rows: [
                [
                  'GitHub Pages',
                  'Push your files to a GitHub repository and turn on Pages in its settings.',
                  'Good if you already use Git; gives you a `github.io` address.',
                ],
                [
                  'Netlify',
                  'Connect a Git repository or drag and drop your site folder.',
                  'Offers extras such as form handling and preview deploys.',
                ],
                [
                  'Cloudflare Pages',
                  'Connect a Git repository or upload your files directly.',
                  "Runs on Cloudflare's large global network.",
                ],
              ],
            },
            {
              kind: 'p',
              text: "Free plans have limits (bandwidth, build minutes, number of sites) and providers change their plans and dashboards over time. Always read the provider's own current documentation for exact steps and limits.",
            },
            { kind: 'h', text: 'The Git-based workflow' },
            {
              kind: 'p',
              text: 'The most common setup is to keep your site in a Git repository on a service like GitHub, then let the host publish it. Every time you push a change, the host updates your site within a minute or two. The commands to put a folder under Git and push it look like this (the repository URL comes from the repository page you create):',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `cd my-profile
git init
git add .
git commit -m "First version of my profile site"
git branch -M main
git remote add origin <your-repository-url>
git push -u origin main`,
            },
            {
              kind: 'p',
              text: "Then, in the host's dashboard, you connect that repository. For a plain HTML site there is **no build command**, and the folder to publish is the repository root (or whichever folder contains `index.html`).",
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Not ready for Git? Some hosts accept a direct upload of your folder. It is a fine way to get online today; you can switch to Git later.',
            },
            { kind: 'h', text: 'After the first deploy' },
            {
              kind: 'list',
              items: [
                'Open the address the host gives you on your phone and on a computer.',
                'Click every link: a 404 page usually means a wrong path or wrong letter case.',
                'Check that the address starts with `https://`; free hosts provide HTTPS on their own addresses.',
                'Make a small change, push or upload it again, and confirm the live site updates.',
              ],
            },
            {
              kind: 'p',
              text: "Remember the contact form from the HTML module: a static host has no server code to receive a POST. Options are a `mailto:` link, a host feature for forms (Netlify offers one), or a third-party form service. Read their privacy terms before collecting visitors' data.",
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Everything you publish to a public repository and a public site can be seen by anyone. Never commit passwords, private keys or personal data you would not put on a billboard.',
            },
            { kind: 'h', text: 'Choosing a host and keeping your repository clean' },
            {
              kind: 'p',
              text: 'For a personal static site, any of the three services is a good choice. These questions help you decide:',
            },
            {
              kind: 'list',
              items: [
                'Do you already use GitHub? Then GitHub Pages keeps everything in one place.',
                'Do you want preview links for changes before they go live, or simple form handling? Netlify and Cloudflare Pages offer preview deployments.',
                "Do you want to manage your domain's DNS with the same company as your hosting? Cloudflare does both.",
                'Will you add a build step later, such as a static site generator? All three can run builds; check their current free limits.',
              ],
            },
            {
              kind: 'p',
              text: 'If you use Git, add a `.gitignore` file so system and editor junk never ends up in your repository or on your site:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `# .gitignore
.DS_Store
Thumbs.db
.vscode/
node_modules/`,
            },
            {
              kind: 'p',
              text: 'Also add a short `README.md` describing what the site is and how to run it locally. Future you will thank present you.',
            },
          ],
          takeaways: [
            'A static site is a folder of files served as-is, which is cheap and fast to host.',
            'GitHub Pages, Netlify and Cloudflare Pages all offer free static hosting with HTTPS.',
            'The common workflow is: push to a Git repository, connect it to the host, publish on every push.',
            'Plain HTML sites need no build command; publish the folder that contains `index.html`.',
          ],
          exercise: {
            title: 'Publish your site',
            steps: [
              'Pick one host and read its current getting-started guide for static sites.',
              'Publish your three-page site either through a Git repository or a direct upload.',
              'Open the live address on your phone and click every link and image.',
              'Fix any broken path, publish again, and confirm the fix is live.',
              'Write down your live address; you will connect a domain to it in the next lesson.',
            ],
          },
          quiz: [
            {
              question: 'What build command does a plain HTML and CSS site need on a static host?',
              options: ['`npm run build`', 'None', '`make site`'],
              answer: 1,
              explain: 'Plain HTML and CSS files are already ready to serve; there is nothing to build.',
            },
            {
              question: 'Why can a static site not process a form POST by itself?',
              options: [
                'HTML forms are not allowed on static hosts.',
                'Static hosts block all POST requests to protect privacy.',
                'There is no server code running to receive and handle the data.',
              ],
              answer: 2,
              explain:
                'Static hosting only serves files, so form data needs a mailto link, a host feature or a separate service.',
            },
          ],
        },
        {
          title: 'Domains and HTTPS',
          minutes: 25,
          summary:
            'Learn how domain names point to your host through DNS, how to connect your own domain, and why HTTPS matters.',
          body: [
            {
              kind: 'p',
              text: 'Your site already works on the address the host gave you, which is enough for many projects. A custom domain like `alexdoe.example` looks more professional and stays yours even if you change hosts. This lesson explains how domains and HTTPS work so you can set them up with any registrar and host.',
            },
            { kind: 'h', text: 'Domains and DNS' },
            {
              kind: 'p',
              text: "A **domain name** is a human-friendly name. You rent it yearly from a **registrar** (a company accredited to sell domains). The **Domain Name System (DNS)** is the internet's phone book: it turns names into the addresses of servers. When you connect a domain to your host, you add **DNS records** at your registrar (or DNS provider) that point to the host.",
            },
            {
              kind: 'table',
              head: ['Record', 'What it does', 'Typical use'],
              rows: [
                ['`A`', 'Points a name to an IPv4 address.', 'The bare domain `alexdoe.example`.'],
                ['`AAAA`', 'Points a name to an IPv6 address.', 'Same, for IPv6.'],
                ['`CNAME`', 'Points a name to another name.', "`www.alexdoe.example` to your host's address."],
                ['`TXT`', 'Holds text.', 'Proving to a host that you own the domain.'],
              ],
            },
            {
              kind: 'p',
              text: "Your host's documentation tells you exactly which records and values to add. The usual flow is: add the custom domain in the host's dashboard, copy the records it shows, add them at your registrar, then wait.",
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'DNS changes are cached around the world, so they can take from a few minutes to many hours to show up everywhere. If it does not work immediately, double-check the records and give it time before changing things again.',
            },
            {
              kind: 'p',
              text: 'You can check what DNS returns from a terminal:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `# macOS and Linux
dig alexdoe.example +short
dig www.alexdoe.example CNAME +short

# Windows
nslookup alexdoe.example`,
            },
            { kind: 'h', text: 'HTTPS and certificates' },
            {
              kind: 'p',
              text: '**HTTPS** encrypts traffic between the visitor and your site, so nobody on the network can read or change it. Browsers mark plain HTTP pages as "Not secure", and many modern features only work over HTTPS. HTTPS needs a **TLS certificate** that proves the server is allowed to serve your domain.',
            },
            {
              kind: 'p',
              text: 'The free static hosts from the last lesson issue and renew certificates for custom domains automatically once your DNS points to them. Usually you only have to wait until the certificate is ready, then switch on the option that redirects HTTP to HTTPS if it is not on by default.',
            },
            { kind: 'h', text: 'Final checks' },
            {
              kind: 'list',
              ordered: true,
              items: [
                'Both `alexdoe.example` and `www.alexdoe.example` load your site (one can redirect to the other).',
                'Typing `http://` redirects to `https://`, and the browser shows no warning.',
                'Your pages contain no `http://` links to images or stylesheets; those would be blocked or flagged as "mixed content".',
                'Your registrar account has a strong password, two-factor authentication and auto-renew turned on, so you do not lose the domain.',
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'A domain costs money every year, and some registrars offer a cheap first year with a much higher renewal price. Check the renewal price before you buy. A custom domain is optional for this course.',
            },
            {
              kind: 'p',
              text: 'Congratulations: you have gone from an empty file to a styled, responsive, accessible site on the internet. Keep improving it, and use [MDN Learn web development](https://developer.mozilla.org/en-US/docs/Learn_web_development) to go deeper on anything that caught your interest.',
            },
            { kind: 'h', text: 'Apex, www and subdomains' },
            {
              kind: 'p',
              text: 'The bare domain (`alexdoe.example`) is called the **apex** or root. Many people also type `www.`, so set up both and pick one as the main address; the host can redirect the other. Some DNS standards do not allow a `CNAME` at the apex, which is why hosts often ask for `A` records there, or support a provider-specific alias record.',
            },
            {
              kind: 'p',
              text: 'You can create as many **subdomains** as you like for free, such as `blog.alexdoe.example` or `cv.alexdoe.example`, each pointing at a different site with its own `CNAME` record.',
            },
            {
              kind: 'table',
              head: ['Name', 'Type', 'Points to (example)'],
              rows: [
                ['`alexdoe.example`', '`A`', 'An IP address your host gives you'],
                ['`www`', '`CNAME`', "Your site's address at the host"],
                ['`blog`', '`CNAME`', "Another site's address at a host"],
                ['`alexdoe.example`', '`MX`', 'Your email provider (only if you use email on this domain)'],
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'If your domain already has email, do not delete its `MX` or `TXT` records while setting up the website. Change only the records your host tells you to.',
            },
          ],
          takeaways: [
            'A domain is rented from a registrar; DNS records point it at your host.',
            '`A`/`AAAA` records point to addresses, `CNAME` points one name to another.',
            'DNS changes can take time to spread; be patient before re-editing.',
            'Free static hosts provide automatic TLS certificates, so your site can use HTTPS.',
          ],
          exercise: {
            title: 'Go live properly (module project)',
            steps: [
              "Decide whether to use the host's free address or a custom domain; both complete this project.",
              "If you use a domain, add it in your host's dashboard and create the DNS records it lists at your registrar.",
              'Use `dig` or `nslookup` to confirm the records, and wait for the certificate to be issued.',
              'Check that `http://` redirects to `https://` and that there are no mixed-content warnings in the browser console.',
              'Share the live address with a friend and ask them to try it on their phone. Your site, live on the internet, is the final project.',
            ],
          },
          quiz: [
            {
              question: 'Which DNS record type points `www.alexdoe.example` to another host name?',
              options: ['`A`', '`TXT`', '`CNAME`', '`MX`'],
              answer: 2,
              explain: 'A `CNAME` record maps one name to another name. `A` records map a name to an IPv4 address.',
            },
            {
              question: 'What is "mixed content"?',
              options: [
                'An HTTPS page that loads resources over plain HTTP.',
                'A page that uses both HTML and CSS.',
                'A site hosted on two providers at once.',
              ],
              answer: 0,
              explain:
                'Loading `http://` resources on an HTTPS page weakens its security, so browsers block or flag them.',
            },
          ],
        },
      ],
    },
  ],
};

export default content;
