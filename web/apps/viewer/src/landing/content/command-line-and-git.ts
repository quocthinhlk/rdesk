import type { CourseContent } from '../lesson-types.ts';

const content: CourseContent = {
  slug: 'command-line-and-git',
  modules: [
    // Module 1: The shell
    {
      lessons: [
        {
          title: 'Files and directories',
          minutes: 25,
          summary:
            'Open a terminal, find out where you are, move around, and create, copy, move and delete files with a handful of commands.',
          body: [
            {
              kind: 'p',
              text: "The terminal looks old-fashioned, but it is the fastest way to do repetitive work with files, and almost every developer tool expects you to use it. On macOS open **Terminal** (or iTerm2); on Linux open your distribution's terminal app. You type a command, press Enter, and the **shell** (usually zsh on macOS and bash on Linux) runs it. Everything in this lesson works the same in both.",
            },
            {
              kind: 'p',
              text: 'Throughout this module you will tidy a messy downloads folder. Make a practice copy first, so nothing real is at risk:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `mkdir -p ~/practice/downloads
cd ~/practice/downloads
touch report-2024.pdf invoice_march.pdf "holiday photo.jpg" IMG_0042.jpg IMG_0043.png
touch notes.txt todo.txt song.mp3 data.csv "data copy.csv" installer.dmg`,
              caption: '`touch` creates empty files. Quotes keep a name with a space together.',
            },
            { kind: 'h', text: 'Where am I, and what is here?' },
            {
              kind: 'code',
              lang: 'bash',
              code: `pwd          # print working directory: the folder you are in
ls           # list what is here
ls -l        # long format: permissions, owner, size, date
ls -la       # also show hidden files (names starting with a dot)
ls -lh       # human-readable sizes like 4.0K and 12M`,
            },
            {
              kind: 'p',
              text: 'Your files form a tree. A **path** is the route to a file through that tree. An **absolute path** starts at the root `/`, such as `/Users/sam/practice` on macOS or `/home/sam/practice` on Linux. A **relative path** starts from where you are now. Three shortcuts appear everywhere: `~` is your home folder, `.` is the current folder and `..` is the folder above it.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `cd ~/practice     # go to a folder (absolute, via ~)
cd downloads      # go into a subfolder (relative)
cd ..             # up one level
cd -              # back to the previous folder
cd                # straight home`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Press **Tab** to complete file and folder names, and the **Up arrow** to bring back earlier commands. They save more typing than anything else in this course.',
            },
            { kind: 'h', text: 'Creating, copying, moving and deleting' },
            {
              kind: 'table',
              head: ['Command', 'What it does'],
              rows: [
                ['`mkdir images`', 'Make a folder; `mkdir -p a/b/c` makes the whole chain'],
                ['`touch notes.txt`', 'Create an empty file, or update the date of an existing one'],
                ['`cp notes.txt notes-backup.txt`', 'Copy a file; `cp -r` copies a folder and everything in it'],
                ['`mv todo.txt archive/`', 'Move a file into a folder'],
                ['`mv IMG_0042.jpg beach.jpg`', 'Rename: moving to a new name in the same folder'],
                ['`rm installer.dmg`', 'Delete a file; `rm -r folder` deletes a folder and its contents'],
              ],
            },
            {
              kind: 'p',
              text: 'The shell expands **wildcards** before the command runs. `*` matches any run of characters and `?` matches exactly one, so `*.pdf` means "every name ending in .pdf" and `IMG_00??.*` matches `IMG_0042.jpg` and `IMG_0043.png`.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `mkdir -p documents images
mv *.pdf documents/
mv *.jpg *.png images/
mv "data copy.csv" data-copy.csv   # quotes, because of the space
ls -R                              # list this folder and every subfolder`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: '`rm` does not use the Trash. A deleted file is gone. Before running `rm` with a wildcard, run `ls` with the same pattern to see exactly what it will match, or use `rm -i` to confirm each file.',
            },
            { kind: 'h', text: 'Looking inside files' },
            {
              kind: 'code',
              lang: 'bash',
              code: `cat notes.txt          # print a whole file
less notes.txt         # page through a long file (Space, b, /search, q to quit)
head -n 5 data.csv     # first 5 lines
tail -n 20 log.txt     # last 20 lines; tail -f keeps following new lines
open .                 # macOS: open this folder in Finder (xdg-open . on most Linux desktops)`,
            },
            {
              kind: 'p',
              text: 'Hidden files and folders start with a dot, such as `.zshrc` or `.git`. They are ordinary files that programs use for settings, hidden only to keep listings tidy. `ls -a` shows them. Leave them alone until you know what they do.',
            },
            { kind: 'h', text: 'Getting help' },
            {
              kind: 'p',
              text: 'Every standard command has a manual page: `man ls` opens it (press `q` to quit, `/` to search). Many tools also print a short summary with `--help`. Small differences exist between macOS and Linux versions of the same command, so when an option does not work, check the manual on the machine you are using. The first lecture of [The Missing Semester](https://missing.csail.mit.edu/) is a great companion to this lesson.',
            },
          ],
          takeaways: [
            '`pwd`, `ls` and `cd` tell you where you are and move you around.',
            'Absolute paths start at `/`; relative paths start where you are; `~` is home.',
            '`mkdir`, `cp`, `mv` and `rm` create, copy, move or rename, and delete.',
            'Wildcards like `*.pdf` are expanded by the shell; check them with `ls` before deleting.',
          ],
          exercise: {
            title: 'Find your way around the practice folder',
            steps: [
              'Create `~/practice/downloads` with the files above.',
              'Use `pwd` and `ls -la` to confirm where you are and what is there.',
              'Make folders `documents`, `images`, `audio` and `other`, and move each file into the right one using wildcards.',
              'Rename `"holiday photo.jpg"` to `holiday-photo.jpg`.',
              'Copy the whole `documents` folder to `documents-backup` with `cp -r`, then delete the backup with `rm -r` after checking it with `ls`.',
            ],
          },
          quiz: [
            {
              question: 'You are in `~/practice/downloads`. Where does `cd ..` take you?',
              options: ['`~`', '`~/practice`', '`/`', '`~/practice/downloads/..` does not exist'],
              answer: 1,
              explain: '`..` is the parent of the current folder, which is `~/practice`.',
            },
            {
              question: 'How do you rename `a.txt` to `b.txt`?',
              options: ['`rename a.txt b.txt`', '`cp a.txt b.txt`', '`mv a.txt b.txt`'],
              answer: 2,
              explain: 'Renaming is moving a file to a new name. `cp` would leave the old file in place.',
            },
          ],
        },
        {
          title: 'Pipes and redirection',
          minutes: 25,
          summary:
            "Send a command's output into a file or into another command, and build small, powerful one-liners from simple tools.",
          body: [
            {
              kind: 'p',
              text: 'Most command-line tools do one small job: sort lines, count them, keep the ones that match. The magic is in connecting them. Every program has three standard streams, and the shell lets you point them wherever you like.',
            },
            {
              kind: 'table',
              head: ['Stream', 'Number', 'Default', 'Used for'],
              rows: [
                ['Standard input (stdin)', '0', 'Your keyboard', 'Data the program reads'],
                ['Standard output (stdout)', '1', 'The terminal', 'Normal results'],
                ['Standard error (stderr)', '2', 'The terminal', 'Error messages and warnings'],
              ],
            },
            { kind: 'h', text: 'Redirecting to and from files' },
            {
              kind: 'code',
              lang: 'bash',
              code: `ls > listing.txt            # write stdout to a file (replaces its content)
date >> log.txt             # append to the end of a file
ls nothing-here 2> errors.txt   # write only stderr to a file
ls * nothing-here > all.txt 2>&1   # send stderr to the same place as stdout
sort < listing.txt          # read stdin from a file
ls nothing-here 2> /dev/null    # throw errors away`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'A single `>` empties the file before the command even starts. `sort data.csv > data.csv` leaves you with an empty file. Write to a new name, then rename it.',
            },
            { kind: 'h', text: 'Pipes' },
            {
              kind: 'p',
              text: "The pipe `|` connects one command's stdout to the next command's stdin. Each tool stays simple, and together they answer real questions:",
            },
            {
              kind: 'table',
              head: ['Tool', 'What it does'],
              rows: [
                ['`sort`', 'Sort lines; `-n` numerically, `-r` in reverse, `-h` for sizes like 2K and 1M'],
                ['`uniq -c`', 'Collapse repeated adjacent lines and count them (sort first!)'],
                ['`wc -l`', 'Count lines'],
                ['`head -n 5` / `tail -n 5`', 'Keep the first or last lines'],
                ['`grep pattern`', 'Keep lines that match; `-v` keeps those that do not, `-i` ignores case'],
                ['`cut -d, -f2`', 'Keep the second comma-separated field'],
                ['`tr a-z A-Z`', 'Translate characters, here to upper case'],
              ],
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `cd ~/practice/downloads

# How many files are there?
ls | wc -l

# Which file extensions are most common?
ls | grep '\\.' | sed 's/.*\\.//' | sort | uniq -c | sort -rn

# The five biggest items in this folder
du -sh * | sort -rh | head -n 5

# Save a report and see it on screen at the same time
ls -l | tee report.txt`,
            },
            {
              kind: 'p',
              text: 'Read the extensions pipeline from left to right: list the names, keep names containing a dot, delete everything up to the last dot so only the extension remains, sort so equal lines sit together, count them, and sort by count with the biggest first. When a pipeline gives a surprising answer, cut it short and look at the output after each step.',
            },
            { kind: 'h', text: 'Pipelines on real data' },
            {
              kind: 'p',
              text: 'Text tools shine on simple data files such as CSV exports. Make a small one and ask it questions:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `printf 'date,shop,amount\\n2026-01-02,market,12.50\\n2026-01-03,bakery,4.20\\n2026-01-05,market,30.00\\n' > expenses.csv

tail -n +2 expenses.csv | cut -d, -f2 | sort | uniq -c   # visits per shop
grep market expenses.csv | wc -l                         # how many market rows
sort -t, -k3 -n expenses.csv | tail -n 1                 # the biggest amount`,
              caption:
                '`tail -n +2` starts at line 2, skipping the header. `sort -t, -k3 -n` sorts numerically by the third comma-separated field.',
            },
            { kind: 'h', text: 'Chaining commands' },
            {
              kind: 'p',
              text: 'Each command finishes with an **exit status**: `0` means success, anything else means failure. The shell uses it to chain commands:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `mkdir -p archive && mv *.txt archive/   # run the second only if the first succeeded
cd missing-folder || echo "no such folder"   # run the second only if the first failed
ls ; echo "done"                         # run both, no matter what
echo $?                                  # print the exit status of the last command`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'When `ls` writes into a pipe instead of the terminal, it prints one name per line. That is why `ls | wc -l` counts files correctly even though `ls` alone shows columns.',
            },
          ],
          takeaways: [
            '`>` writes, `>>` appends, `2>` redirects errors and `<` reads from a file.',
            "A pipe `|` feeds one command's output into the next command.",
            'Small tools (`sort`, `uniq`, `grep`, `head`, `wc`) combine into powerful one-liners.',
            '`&&` runs the next command only after success; `||` only after failure.',
          ],
          exercise: {
            title: 'Report on the messy folder',
            steps: [
              'Recreate the practice files if you moved them, and add a few more with `touch`.',
              'Count the files with `ls | wc -l` and save the count to `report.txt` using `>`.',
              'Append the extension count from the pipeline above to `report.txt` using `>>`.',
              'Run a command that fails (such as `ls missing`) and send its error to `errors.txt`.',
              'Open `report.txt` with `cat report.txt` and check that it contains both results.',
            ],
          },
          quiz: [
            {
              question: 'What does `ls | wc -l` print?',
              options: [
                'The number of files in the folder',
                'The size of the folder',
                'The longest file name',
                'Nothing, because `ls` writes to the screen',
              ],
              answer: 0,
              explain: 'The pipe sends one name per line to `wc -l`, which counts the lines.',
            },
            {
              question: 'Why do you `sort` before `uniq -c`?',
              options: [
                '`uniq` only reads sorted files',
                '`uniq` only merges repeated lines that are next to each other',
                'It makes the counts bigger',
              ],
              answer: 1,
              explain: 'Without sorting, the same value in two places is counted as two separate groups.',
            },
          ],
        },
        {
          title: 'Finding things',
          minutes: 25,
          summary:
            'Find files by name, size and age with `find`, search inside files with `grep`, and act on the results safely.',
          body: [
            {
              kind: 'p',
              text: 'Once you have more than a screenful of files, looking is slower than asking. Two tools answer almost every "where is it?" question: `find` searches by file name and properties, and `grep` searches by content.',
            },
            { kind: 'h', text: 'Finding files by name, type, size and age' },
            {
              kind: 'code',
              lang: 'bash',
              code: `find . -name '*.pdf'              # PDFs here and in every subfolder
find . -iname '*.JPG'             # same, ignoring upper/lower case
find . -type d                    # only directories (-type f for files)
find . -type f -size +10M         # files bigger than 10 MB
find . -type f -mtime -7          # changed in the last 7 days
find . -type f -mtime +30         # not changed for more than 30 days
find ~/practice -name '*copy*' -type f   # likely duplicates`,
              caption: 'Quote the pattern so `find`, not the shell, expands the `*`.',
            },
            {
              kind: 'p',
              text: 'Conditions next to each other must all be true, so `find . -type f -name \'*.csv\' -mtime -7` means "files, named .csv, changed this week". Use `-o` for "or" and `!` for "not".',
            },
            { kind: 'h', text: 'Acting on what you found' },
            {
              kind: 'code',
              lang: 'bash',
              code: `# Show details of big files
find . -type f -size +1M -exec ls -lh {} +

# Move every PDF, wherever it is, into documents/
mkdir -p documents
find . -name '*.pdf' -not -path './documents/*' -exec mv {} documents/ \\;

# Delete empty files - run without -delete first to see the list!
find . -type f -empty
find . -type f -empty -delete`,
            },
            {
              kind: 'list',
              items: [
                '`-exec cmd {} +` runs the command once with many file names; `-exec cmd {} \\;` runs it once per file. `{}` stands for the file name.',
                '`-delete` removes matching files immediately and permanently. Always run the same `find` without it first.',
                'Names with spaces are handled correctly by `-exec`. If you pipe to `xargs`, use `find ... -print0 | xargs -0 ...` for the same safety.',
              ],
            },
            { kind: 'h', text: 'Searching inside files' },
            {
              kind: 'code',
              lang: 'bash',
              code: `grep 'milk' notes.txt              # lines in one file that contain "milk"
grep -i 'todo' *.txt               # ignore case, in several files
grep -rn 'password' .              # recursive, with line numbers
grep -rl 'invoice' ~/practice      # only print the names of matching files
grep -v '^#' config.txt            # lines that do NOT start with #
grep -c ',' data.csv               # count matching lines`,
            },
            {
              kind: 'p',
              text: 'The pattern is a **regular expression**. Most characters match themselves; a few are special: `^` is the start of a line, `$` the end, `.` any single character, and `*` "repeat the previous thing". Wrap patterns in single quotes so the shell leaves them alone.',
            },
            {
              kind: 'p',
              text: 'The two tools combine well. To search only some files, let `grep` filter by name with `--include`, or let `find` pick the files and hand them to `grep`:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `grep -rn --include='*.sh' 'mv ' ~/practice                   # "mv " in shell scripts only
find ~/practice -name '*.txt' -mtime -7 -exec grep -l 'todo' {} +   # recent .txt files mentioning todo`,
            },
            { kind: 'h', text: 'Finding commands and past commands' },
            {
              kind: 'list',
              items: [
                '`command -v git` prints where a program lives, or nothing if it is not installed.',
                '`history | grep find` lists earlier commands that used `find`.',
                'Press **Ctrl+R** and start typing to search your history interactively; press Ctrl+R again for older matches.',
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'If you install `ripgrep` (`rg`) or `fd` later, you will find they are faster, friendlier versions of `grep -r` and `find`. Learning the classic tools first means you can work on any machine, including servers where nothing extra is installed.',
            },
          ],
          takeaways: [
            '`find` searches by name, type, size and age; quote the name pattern.',
            '`-exec ... {} +` acts on the results; run without `-delete` first.',
            '`grep` searches inside files; `-r` recursive, `-i` ignore case, `-n` line numbers.',
            'Ctrl+R searches your command history.',
          ],
          exercise: {
            title: 'Organize a messy folder with commands (module project)',
            steps: [
              'Rebuild `~/practice/downloads` with at least 15 files of mixed types, a few inside subfolders, some with spaces in their names.',
              'Write a `report.txt` that lists the extension counts and the five biggest files, using pipes and redirection.',
              'Use `find` with `-exec mv` to move files into `documents`, `images`, `audio` and `other` folders.',
              "Use `find -empty` and `find -name '*copy*'` to list candidates for deletion; delete only after checking the list.",
              'Save every command you used, in order, to `organize-steps.txt`, so you could repeat the job next month.',
            ],
          },
          quiz: [
            {
              question: "Why should you quote the pattern in `find . -name '*.pdf'`?",
              options: [
                '`find` requires quotes around every argument',
                'Quotes make the search case-insensitive',
                'Without quotes the shell may expand `*.pdf` itself before `find` sees it',
              ],
              answer: 2,
              explain:
                'If PDFs exist in the current folder, the shell would replace the pattern with their names and `find` would search for the wrong thing.',
            },
            {
              question: 'Which command lists only the names of files under `~/notes` that contain "budget"?',
              options: [
                '`find ~/notes -name budget`',
                '`grep -c budget ~/notes`',
                '`ls ~/notes | grep budget`',
                '`grep -rl budget ~/notes`',
              ],
              answer: 3,
              explain:
                '`-r` searches the whole folder tree and `-l` prints file names instead of matching lines. The `find` and `ls` versions look at names, not content.',
            },
          ],
        },
      ],
    },

    // Module 2: Scripting
    {
      lessons: [
        {
          title: 'Variables and loops',
          minutes: 30,
          summary:
            'Turn the commands you typed by hand into a script: a file of commands with variables, conditions and loops that you can run again any time.',
          body: [
            {
              kind: 'p',
              text: 'If you typed the same commands twice, it is time for a **script**. A shell script is a text file of commands that the shell runs from top to bottom. In this module you will write a script that tidies the downloads folder, then a backup script that runs on a schedule.',
            },
            { kind: 'h', text: 'Your first script' },
            {
              kind: 'code',
              lang: 'bash',
              code: `#!/usr/bin/env bash
# hello.sh - a first script
name="Sam"
today=$(date +%Y-%m-%d)
echo "Hello, $name. Today is $today."
echo "You are in $(pwd)"`,
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `mkdir -p ~/practice/scripts && cd ~/practice/scripts
# save the file above as hello.sh, then:
chmod +x hello.sh     # make it executable (once)
./hello.sh            # run it`,
            },
            {
              kind: 'list',
              items: [
                'The first line, the **shebang**, tells the system which program runs the file. `#!/usr/bin/env bash` finds bash on both macOS and Linux.',
                'Assign with `name="Sam"` and **no spaces** around `=`. `name = "Sam"` tries to run a command called `name`.',
                "Read a variable with `$name`. Inside double quotes it is replaced; inside single quotes it is not: `'$name'` prints `$name`.",
                '`$(command)` runs a command and drops its output into place. This is called **command substitution**.',
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Always write `"$file"` with double quotes. Without them, a file called `holiday photo.jpg` becomes two words, `holiday` and `photo.jpg`, and your command acts on the wrong things.',
            },
            { kind: 'h', text: 'Making decisions' },
            {
              kind: 'code',
              lang: 'bash',
              code: `dir=~/practice/downloads
if [ -d "$dir" ]; then
  echo "$dir exists"
elif [ -e "$dir" ]; then
  echo "$dir exists but is not a folder"
else
  echo "$dir is missing"
fi`,
            },
            {
              kind: 'table',
              head: ['Test', 'True when'],
              rows: [
                ['`[ -f "$p" ]`', '`$p` is a regular file'],
                ['`[ -d "$p" ]`', '`$p` is a directory'],
                ['`[ -e "$p" ]`', 'Something exists at `$p`'],
                ['`[ -z "$s" ]` / `[ -n "$s" ]`', 'The string is empty / not empty'],
                ['`[ "$a" = "$b" ]`', 'Two strings are equal'],
                ['`[ "$n" -gt 5 ]`', 'A number is greater than 5 (`-lt`, `-eq`, `-ge` and so on)'],
              ],
            },
            { kind: 'h', text: 'Arithmetic' },
            {
              kind: 'p',
              text: 'Shell variables are text, so use `$(( ... ))` when you need to calculate. It handles whole numbers only; for decimals, reach for a tool such as `bc` or `awk`.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `count=0
for f in ~/practice/downloads/*; do
  count=$((count + 1))
done
echo "$count items"
echo "half of that is $((count / 2))"`,
            },
            { kind: 'h', text: 'Loops' },
            {
              kind: 'p',
              text: 'A `for` loop runs the same commands for each item in a list, and a wildcard is the easiest list of files. `case` picks a branch by matching patterns, which is perfect for sorting files by extension. Here is the whole tidy-up job as a script:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `#!/usr/bin/env bash
# organize.sh - sort files in the practice folder by type
cd ~/practice/downloads || exit 1

for f in *; do
  [ -f "$f" ] || continue          # skip folders

  case "$f" in
    *.pdf|*.txt|*.csv|*.docx) dest=documents ;;
    *.jpg|*.jpeg|*.png|*.gif) dest=images ;;
    *.mp3|*.wav|*.m4a)        dest=audio ;;
    *)                        dest=other ;;
  esac

  mkdir -p "$dest"
  mv -n "$f" "$dest/"              # -n: never overwrite an existing file
  echo "moved $f -> $dest/"
done`,
            },
            {
              kind: 'p',
              text: 'To read a file line by line, use a `while` loop: `while read -r line; do echo "got: $line"; done < todo.txt`. The `-r` keeps backslashes in the text as they are.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Run a script with `bash -x ./organize.sh` to see every command printed before it runs. It is the quickest way to find out why a script does something unexpected.',
            },
          ],
          takeaways: [
            'A script starts with `#!/usr/bin/env bash` and needs `chmod +x` once.',
            'Assign without spaces (`x=1`) and read with `"$x"` in double quotes.',
            '`if [ ... ]` tests files and strings; `case` matches patterns.',
            '`for f in *; do ...; done` repeats work for every file.',
          ],
          exercise: {
            title: 'Script the tidy-up',
            steps: [
              'Create `~/practice/scripts` and write `hello.sh`; make it executable and run it.',
              'Rebuild the messy practice folder (a short setup script of `touch` commands helps here).',
              'Write `organize.sh` from this lesson and run it. Check the result with `ls -R ~/practice/downloads`.',
              'Add a counter variable that increases for each moved file, using `count=$((count + 1))`, and print the total at the end.',
              'Run it once more on the tidy folder and confirm it moves nothing and reports `0`.',
            ],
          },
          quiz: [
            {
              question: 'What does `name = "Sam"` (with spaces) do in bash?',
              options: [
                'Assigns "Sam" to `name`',
                'Tries to run a command called `name` with the arguments `=` and `Sam`',
                'Compares `name` with "Sam"',
              ],
              answer: 1,
              explain: 'Assignment must have no spaces around `=`. With spaces, the shell treats `name` as a command.',
            },
            {
              question: 'Why write `mv "$f" images/` instead of `mv $f images/`?',
              options: [
                'Quotes make `mv` faster',
                'Without quotes, a variable cannot be read',
                'Quotes keep a file name with spaces as one argument',
                'Quotes stop `mv` from overwriting files',
              ],
              answer: 2,
              explain: 'Unquoted, `holiday photo.jpg` would be split into two separate arguments.',
            },
          ],
        },
        {
          title: 'Arguments',
          minutes: 25,
          summary:
            'Make scripts reusable by reading arguments and options, checking them, and exiting with clear messages and status codes.',
          body: [
            {
              kind: 'p',
              text: '`organize.sh` only works on one hard-coded folder. Real tools take **arguments**, like `cp source dest`, so the same script works anywhere. This lesson turns it into a small, well-behaved command-line tool.',
            },
            { kind: 'h', text: 'Positional arguments' },
            {
              kind: 'table',
              head: ['Variable', 'Holds'],
              rows: [
                ['`$0`', 'The name the script was run as'],
                ['`$1`, `$2`, ...', 'The first, second, ... argument'],
                ['`$#`', 'How many arguments there are'],
                ['`"$@"`', 'All arguments, each kept as a separate word (always quote it)'],
                ['`$?`', 'The exit status of the last command'],
              ],
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `#!/usr/bin/env bash
# args.sh - show what the script receives
echo "script: $0"
echo "count:  $#"
for arg in "$@"; do
  echo "arg:    $arg"
done`,
            },
            {
              kind: 'code',
              lang: 'text',
              code: `$ ./args.sh one "two words" three
script: ./args.sh
count:  3
arg:    one
arg:    two words
arg:    three`,
            },
            { kind: 'h', text: 'Defaults, checks and exit codes' },
            {
              kind: 'code',
              lang: 'bash',
              code: `#!/usr/bin/env bash
set -euo pipefail

usage() {
  echo "usage: $(basename "$0") [-n] [FOLDER]"
  echo "  Sort files in FOLDER (default: ~/Downloads) into subfolders by type."
  echo "  -n  dry run: show what would move, change nothing"
}

dry_run=false
while getopts "nh" opt; do
  case "$opt" in
    n) dry_run=true ;;
    h) usage; exit 0 ;;
    *) usage >&2; exit 2 ;;
  esac
done
shift $((OPTIND - 1))           # drop the options, keep the rest

dir="\${1:-$HOME/Downloads}"     # first argument, or a default
if [ ! -d "$dir" ]; then
  echo "error: $dir is not a folder" >&2
  exit 1
fi

cd "$dir"
for f in *; do
  [ -f "$f" ] || continue
  case "$f" in
    *.pdf|*.txt|*.csv) dest=documents ;;
    *.jpg|*.jpeg|*.png) dest=images ;;
    *.mp3|*.wav|*.m4a) dest=audio ;;
    *) dest=other ;;
  esac
  if $dry_run; then
    echo "would move $f -> $dest/"
  else
    mkdir -p "$dest" && mv -n "$f" "$dest/"
  fi
done`,
              caption: 'organize.sh, version 2. Try `./organize.sh -n ~/practice/downloads`.',
            },
            {
              kind: 'list',
              items: [
                '`set -euo pipefail` makes the script stop on the first failed command (`-e`), on any unset variable (`-u`), and when any part of a pipeline fails (`pipefail`). Put it at the top of every script.',
                // biome-ignore lint/suspicious/noTemplateCurlyInString: shell parameter expansion, shown as text
                '`${1:-default}` means "the first argument, or `default` if there is none". `${1:?message}` stops the script with `message` if it is missing.',
                '`getopts "nh"` reads the short options `-n` and `-h`. After the loop, `shift` removes them so `$1` is the folder again.',
                'Send errors to stderr with `>&2`, and exit with `0` for success, `1` for a general failure and `2` for wrong usage. Other scripts and schedulers rely on those numbers.',
              ],
            },
            { kind: 'h', text: 'Functions' },
            {
              kind: 'p',
              text: 'Functions group commands under a name inside a script, and they receive their own `$1`, `$2` and `"$@"`, just like a script does. `$*` joins all arguments into one string, which is handy for messages:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `log() {
  echo "$(date '+%H:%M:%S') $*" >&2
}

die() {
  log "error: $*"
  exit 1
}

[ -d "$dir" ] || die "$dir is not a folder"
log "sorting files in $dir"`,
            },
            { kind: 'h', text: 'Making it a real command' },
            {
              kind: 'p',
              text: 'To run the script by name from anywhere, put it in a folder on your `PATH`, the list of folders the shell searches for commands:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `mkdir -p ~/bin
cp organize.sh ~/bin/organize
echo 'export PATH="$HOME/bin:$PATH"' >> ~/.zshrc   # use ~/.bashrc if your shell is bash
source ~/.zshrc
organize -n ~/practice/downloads`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Always add a dry-run option to scripts that move or delete things. Seeing "would move" lines first is how you catch a wrong folder before it costs you files.',
            },
          ],
          takeaways: [
            '`$1`, `$2` and `"$@"` hold the arguments; `$#` counts them.',
            // biome-ignore lint/suspicious/noTemplateCurlyInString: shell parameter expansion, shown as text
            'Use `${1:-default}` for defaults and check inputs before acting.',
            'Start scripts with `set -euo pipefail`.',
            'Print errors to stderr and exit with a non-zero status when something is wrong.',
          ],
          exercise: {
            title: 'Turn organize.sh into a tool',
            steps: [
              'Write `args.sh` and run it with different arguments, including one with spaces.',
              'Update `organize.sh` to version 2 with `-n`, `-h` and a folder argument.',
              'Run `./organize.sh -n ~/practice/downloads` and check the "would move" lines before running it for real.',
              'Run it with a folder that does not exist, then run `echo $?` and confirm the status is `1`.',
              'Install it as `organize` in `~/bin` and run it from a different folder.',
            ],
          },
          quiz: [
            {
              question: 'A script is run as `./backup.sh ~/notes /mnt/usb`. What is `$#`?',
              options: ['`0`', '`1`', '`3`', '`2`'],
              answer: 3,
              explain: '`$#` counts the arguments after the script name: `~/notes` and `/mnt/usb`.',
            },
            {
              // biome-ignore lint/suspicious/noTemplateCurlyInString: shell parameter expansion, shown as text
              question: 'What does `dir="${1:-$HOME/Downloads}"` do?',
              options: [
                'Uses the first argument, or `$HOME/Downloads` when no argument was given',
                'Always uses `$HOME/Downloads`',
                'Deletes the first argument',
              ],
              answer: 0,
              explain: '`:-` supplies a default value when the variable is unset or empty.',
            },
          ],
        },
        {
          title: 'Scheduling a job',
          minutes: 30,
          summary:
            'Write a backup script and let the computer run it on a schedule with cron, with logs you can check afterwards.',
          body: [
            {
              kind: 'p',
              text: 'A backup you have to remember to run is a backup you will forget. In this lesson you will write a backup script, then hand it to **cron**, the classic Unix scheduler that is available on both Linux and macOS.',
            },
            { kind: 'h', text: 'The backup script' },
            {
              kind: 'code',
              lang: 'bash',
              code: `#!/usr/bin/env bash
# backup.sh SOURCE [DEST] - archive SOURCE into DEST with a date stamp
set -euo pipefail

src="\${1:?usage: backup.sh SOURCE [DEST]}"
dest="\${2:-$HOME/backups}"
keep_days=14

if [ ! -d "$src" ]; then
  echo "error: $src is not a folder" >&2
  exit 1
fi
mkdir -p "$dest"

name=$(basename "$src")
stamp=$(date +%Y-%m-%d_%H%M)
archive="$dest/$name-$stamp.tar.gz"

tar -czf "$archive" -C "$(dirname "$src")" "$name"
echo "$(date '+%F %T') created $archive ($(du -h "$archive" | cut -f1))"

# remove archives of this folder older than keep_days
find "$dest" -name "$name-*.tar.gz" -mtime +"$keep_days" -print -delete`,
            },
            {
              kind: 'list',
              items: [
                '`tar -czf archive.tar.gz -C parent name` creates (`c`) a gzip-compressed (`z`) archive file (`f`) of `name`, after changing into `parent`, so paths inside the archive start at the folder name.',
                'The date stamp keeps each run as a separate file, and `find ... -mtime +14 -delete` stops old copies from filling the disk.',
                'Check an archive without unpacking it: `tar -tzf archive.tar.gz | head`. Restore it with `tar -xzf archive.tar.gz -C /some/folder`.',
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'A backup on the same disk does not protect you from a dead disk or a lost laptop. Point `DEST` at an external drive or a synced folder, and test a restore now and then: an archive you have never restored is a hope, not a backup.',
            },
            { kind: 'h', text: 'Cron in five fields' },
            {
              kind: 'p',
              text: 'Open your personal schedule with `crontab -e` (it opens in your default editor; set `EDITOR=nano` first if you prefer nano). Each line is a schedule plus a command:',
            },
            {
              kind: 'code',
              lang: 'text',
              code: `# ┌ minute (0-59)
# │  ┌ hour (0-23)
# │  │  ┌ day of month (1-31)
# │  │  │  ┌ month (1-12)
# │  │  │  │  ┌ day of week (0-6, Sunday = 0)
# │  │  │  │  │
  30 2  *  *  *  /Users/sam/bin/backup.sh /Users/sam/Documents /Volumes/Backup >> /Users/sam/backup.log 2>&1`,
              caption: 'Every day at 02:30. On Linux, home folders look like /home/sam.',
            },
            {
              kind: 'table',
              head: ['Schedule', 'Meaning'],
              rows: [
                ['`0 * * * *`', 'At minute 0 of every hour'],
                ['`*/15 * * * *`', 'Every 15 minutes'],
                ['`0 9 * * 1-5`', '09:00 on weekdays'],
                ['`0 3 1 * *`', '03:00 on the first day of each month'],
              ],
            },
            { kind: 'h', text: 'Why cron jobs fail, and how to tell' },
            {
              kind: 'list',
              items: [
                'Cron runs with a tiny environment: a short `PATH`, no aliases, none of your shell settings. Use **absolute paths** for the script, its arguments and any program that is not in `/usr/bin` or `/bin`.',
                'Nobody sees the output, so redirect it: `>> /path/backup.log 2>&1` keeps both normal output and errors.',
                'A `%` in a crontab line is special and must be written `\\%`. Keeping the `date` formatting inside the script avoids the problem.',
                'The computer must be awake at that time; cron does not catch up on runs missed while it was asleep or off.',
                "On recent macOS versions, cron may need **Full Disk Access** (System Settings, Privacy & Security) before it can read folders such as Documents. Apple's own scheduler, launchd, is the alternative on a Mac.",
              ],
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `crontab -l                 # show your current schedule
tail -n 20 ~/backup.log    # did last night's run work?
ls -lh ~/backups           # are the archives there?`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'To test a new cron line, schedule it for two minutes from now, wait, check the log, then change it to the real time.',
            },
          ],
          takeaways: [
            '`tar -czf` packs a folder into one compressed archive.',
            'A crontab line is five time fields followed by a command.',
            'Use absolute paths and redirect output to a log in every cron job.',
            'Test restores, and keep backups on a different disk.',
          ],
          exercise: {
            title: 'A backup script (module project)',
            steps: [
              'Write `backup.sh` from this lesson in `~/practice/scripts` and make it executable.',
              'Run it by hand on `~/practice/downloads` and list the archive with `tar -tzf`.',
              'Restore the archive into `/tmp/restore-test` and compare it with the original using `diff -r`.',
              'Add a crontab line that runs it every day, writing to a log file, and test it with a time two minutes ahead.',
              'Run `./backup.sh` with no arguments and with a missing folder, and check that both give a clear error and a non-zero exit status.',
            ],
          },
          quiz: [
            {
              question: 'Which crontab schedule means "at 18:00 every Friday"?',
              options: ['`18 0 * * 5`', '`0 18 5 * *`', '`0 18 * * 5`', '`* 18 * * 5`'],
              answer: 2,
              explain:
                'The fields are minute, hour, day of month, month, day of week. `* 18 * * 5` would run every minute between 18:00 and 18:59.',
            },
            {
              question:
                'A script works in your terminal but fails under cron with "command not found". What is the most likely cause?',
              options: [
                'Cron runs with a minimal `PATH`, so the program is not found',
                'Cron cannot run bash scripts',
                'The script needs to be renamed to end in `.cron`',
              ],
              answer: 0,
              explain: 'Use absolute paths to programs, or set `PATH` at the top of the script or crontab.',
            },
          ],
        },
      ],
    },

    // Module 3: Git alone
    {
      lessons: [
        {
          title: 'Commits',
          minutes: 30,
          summary:
            'Set up Git, turn a folder into a repository, and record snapshots of your work with clear commit messages.',
          body: [
            {
              kind: 'p',
              text: '**Git** records snapshots of a folder over time. Each snapshot is a **commit**: the state of every tracked file, plus who made it, when and why. With that history you can see what changed, go back to any version, and work on several ideas at once without losing anything. You will practise on the `~/practice/scripts` folder that holds your shell scripts.',
            },
            { kind: 'h', text: 'One-time setup' },
            {
              kind: 'code',
              lang: 'bash',
              code: `git --version                                   # check it is installed
git config --global user.name "Sam Lee"
git config --global user.email "sam@example.com"
git config --global init.defaultBranch main
git config --global core.editor "nano"           # or "code --wait" for VS Code`,
              caption:
                'On macOS, running `git` for the first time may offer to install the Command Line Tools. Accept.',
            },
            { kind: 'h', text: 'The three areas' },
            {
              kind: 'p',
              text: 'Git keeps your work in three places, and most confusion clears up once you see them:',
            },
            {
              kind: 'table',
              head: ['Area', 'What it is', 'Move into it with'],
              rows: [
                ['Working tree', 'The files you edit, as they are on disk now', 'Just edit files'],
                ['Staging area (index)', 'The changes you have picked for the next commit', '`git add`'],
                ['Repository', 'The saved history of commits, inside the hidden `.git` folder', '`git commit`'],
              ],
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `cd ~/practice/scripts
git init                      # creates .git; this folder is now a repository
git status                    # what changed, what is staged
git add organize.sh           # stage one file
git add .                     # stage everything in this folder
git commit -m "Add organize and backup scripts"
git log --oneline             # one line per commit, newest first`,
            },
            {
              kind: 'p',
              text: 'Now change something, such as a message in `organize.sh`, and look at it before you commit. `git diff` shows changes not yet staged; `git diff --staged` shows what the next commit will contain. Lines starting with `-` were removed and `+` were added.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `git diff                      # unstaged changes
git add organize.sh
git diff --staged             # staged changes: exactly what you will commit
git commit -m "Print a count of moved files"
git show                      # the latest commit and its changes
git add -p                    # stage part of a file, hunk by hunk`,
            },
            { kind: 'h', text: 'What not to commit' },
            {
              kind: 'p',
              text: 'Some files do not belong in history: logs, backup archives, editor settings, and above all passwords and keys. List them in a `.gitignore` file at the top of the repository, and commit that file.',
            },
            {
              kind: 'code',
              lang: 'text',
              code: `# .gitignore
*.log
*.tar.gz
.DS_Store
.env`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Anything you commit stays in history, even after you delete the file later. If a password or key ever gets committed, treat it as leaked and change it.',
            },
            { kind: 'h', text: 'What a commit is made of' },
            {
              kind: 'p',
              text: 'Every commit has an ID, a long hexadecimal **hash** such as `3f2a9c1e...`, computed from its content and its parent. You can use the first seven or so characters to refer to it. Each commit points to the commit before it, which is how Git builds history as a chain.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `git log --stat -3           # last 3 commits with the files they touched
git show 3f2a9c1            # one commit in full
git log --oneline -- backup.sh   # only commits that changed backup.sh`,
            },
            { kind: 'h', text: 'Writing good commit messages' },
            {
              kind: 'list',
              items: [
                'One commit, one idea. "Add dry-run option" is a good commit; "Lots of fixes" is not.',
                'Write a short summary line in the imperative mood, as if giving an order: "Add", "Fix", "Remove". Around 50 characters fits well in tools.',
                'For anything non-obvious, leave a blank line and explain **why** in the body. The diff already shows what changed.',
                'Commit often. Small commits are easy to review, easy to undo and easy to understand months later.',
              ],
            },
            {
              kind: 'p',
              text: 'Chapter 2 of [Pro Git](https://git-scm.com/book/en/v2) covers these basics in more depth, and the whole book is free to read online.',
            },
          ],
          takeaways: [
            'A commit is a snapshot of your files with a message explaining it.',
            'Changes go from the working tree to the staging area (`git add`) to history (`git commit`).',
            '`git status`, `git diff` and `git log --oneline` show where you stand.',
            'Ignore generated files and secrets with `.gitignore`.',
          ],
          exercise: {
            title: 'Start a repository for your scripts',
            steps: [
              'Run the one-time `git config` commands.',
              'In `~/practice/scripts`, run `git init` and make a first commit with your scripts.',
              'Add a `.gitignore` for `*.log` and `*.tar.gz`, and commit it on its own.',
              'Make three small, separate improvements to your scripts, each in its own commit with a clear message.',
              'Run `git log --oneline` and check that someone else could understand the history from the messages alone.',
            ],
          },
          quiz: [
            {
              question: 'You edited a file and ran `git add`. What does `git diff` (with no options) show now?',
              options: [
                'The staged changes',
                'Nothing for that file, because its changes are staged',
                'The whole file',
                'The last commit',
              ],
              answer: 1,
              explain:
                '`git diff` compares the working tree with the staging area. Use `git diff --staged` to see staged changes.',
            },
            {
              question: 'Which commit message follows common conventions best?',
              options: ['`fixed stuff`', '`Changes`', '`Add dry-run option to organize script`', '`WIP!!!`'],
              answer: 2,
              explain: 'It is short, specific and in the imperative mood, so it says what the commit does.',
            },
          ],
        },
        {
          title: 'Branches and merges',
          minutes: 30,
          summary:
            'Work on an idea in its own branch without touching your main line, then merge it back when it is ready.',
          body: [
            {
              kind: 'p',
              text: 'A **branch** lets you try something without disturbing working code. In Git a branch is cheap: it is only a movable label that points at a commit. When you commit on a branch, its label moves forward to the new commit. `HEAD` is Git\'s name for "the branch you are on right now".',
            },
            { kind: 'h', text: 'Creating and switching branches' },
            {
              kind: 'code',
              lang: 'bash',
              code: `git branch                      # list branches; * marks the current one
git switch -c add-logging       # create a branch and switch to it
# ... edit backup.sh, then:
git commit -am "Log the archive size"   # -a stages changes to tracked files
git switch main                 # go back; your files change to match main
git switch add-logging          # and forward again`,
              caption: 'Older guides use `git checkout -b name` and `git checkout name`; they do the same thing.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Commit or stash your changes before switching branches. Git refuses to switch if uncommitted changes would be overwritten, which protects you, but it is easier to start clean.',
            },
            { kind: 'h', text: 'Merging' },
            {
              kind: 'p',
              text: "To bring a branch's work into `main`, switch to `main` and merge the branch in. What happens depends on whether `main` moved in the meantime:",
            },
            {
              kind: 'code',
              lang: 'text',
              code: `Fast-forward: main has no new commits, so its label just moves ahead.

  before:  A---B  main
                \\
                 C---D  add-logging

  after:   A---B---C---D  main, add-logging


Merge commit: both sides have new commits, so Git creates commit M with two parents.

  before:  A---B---E  main
                \\
                 C---D  add-logging

  after:   A---B---E-------M  main
                \\         /
                 C-------D  add-logging`,
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `git switch main
git merge add-logging           # fast-forward or merge commit, as needed
git log --oneline --graph --all # draw the history as a graph
git branch -d add-logging       # delete the label; the commits stay in main`,
            },
            {
              kind: 'p',
              text: 'If both branches changed the same lines, Git stops and asks you to choose; that is a **merge conflict**, covered in the last module. For now, keep branches short-lived and focused, and conflicts will be rare.',
            },
            { kind: 'h', text: 'Seeing what a branch contains' },
            {
              kind: 'p',
              text: 'Before merging, check what you are about to bring in. Two dots mean "commits on the right that are not on the left"; with `git diff`, three dots mean "changes on the branch since it split from main":',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `git log --oneline main..add-logging   # commits only on add-logging
git diff main...add-logging           # what add-logging changed since it branched
git switch -                          # jump back to the branch you were on before`,
            },
            { kind: 'h', text: 'A simple branching habit' },
            {
              kind: 'list',
              ordered: true,
              items: [
                'Keep `main` working at all times.',
                'Start every change on a new branch named after it: `fix-spaces-in-names`, `add-dry-run`.',
                'Commit on the branch as often as you like.',
                'When it works, merge it into `main` and delete the branch.',
              ],
            },
            {
              kind: 'table',
              head: ['Command', 'Does'],
              rows: [
                ['`git branch -v`', 'List branches with their latest commit'],
                ['`git branch -d name`', 'Delete a merged branch (refuses if it is not merged)'],
                ['`git branch -D name`', 'Force-delete a branch, even with unmerged work'],
                ['`git merge --no-ff name`', 'Always create a merge commit, even when a fast-forward is possible'],
                ['`git log main..name`', 'Show commits on `name` that are not on `main` yet'],
              ],
            },
            {
              kind: 'p',
              text: 'Chapter 3 of [Pro Git](https://git-scm.com/book/en/v2) explains branching with more diagrams, and is worth reading once you have tried the commands here.',
            },
          ],
          takeaways: [
            'A branch is a movable label on a commit; creating one is instant.',
            '`git switch -c name` creates a branch and moves you onto it.',
            'Merging is fast-forward when `main` has not moved, otherwise it makes a merge commit.',
            '`git log --oneline --graph --all` shows how branches relate.',
          ],
          exercise: {
            title: 'Branch, merge and look at the graph',
            steps: [
              'In your scripts repository, create a branch `add-dry-run` and add a `-n` option to `backup.sh` in two commits.',
              'Switch to `main` and merge it. Check with `git log --oneline --graph` that it was a fast-forward.',
              'Create branch `better-messages`, commit a change, then switch to `main` and commit an unrelated change to a different file.',
              'Merge `better-messages` into `main` and look at the graph again: you should see a merge commit.',
              'Delete both merged branches with `git branch -d`.',
            ],
          },
          quiz: [
            {
              question: 'What is a Git branch, technically?',
              options: [
                'A full copy of the project folder',
                'A movable pointer to a commit',
                'A separate repository',
                'A list of changed files',
              ],
              answer: 1,
              explain: 'That is why branches are cheap to create: Git only writes a small reference.',
            },
            {
              question: 'When is a merge a fast-forward?',
              options: [
                'When the branch you merge into has no commits that the other branch lacks',
                'When there are no files in the branch',
                'Whenever you use `git merge`',
              ],
              answer: 0,
              explain:
                'If `main` has not moved since the branch started, Git can simply move the `main` label forward.',
            },
          ],
        },
        {
          title: 'Undoing things',
          minutes: 30,
          summary:
            'Discard changes, unstage files, fix the last commit, undo commits safely, and get "lost" work back with the reflog.',
          body: [
            {
              kind: 'p',
              text: 'Everyone makes mistakes in Git. The good news: once something is committed, it is very hard to lose. The trick is picking the right undo for the situation, and knowing which ones throw work away.',
            },
            { kind: 'h', text: 'Which undo do I need?' },
            {
              kind: 'table',
              head: ['Situation', 'Command', 'Loses work?'],
              rows: [
                ['Throw away edits to a file since the last commit', '`git restore file`', 'Yes, those edits'],
                ['Unstage a file but keep the edits', '`git restore --staged file`', 'No'],
                ["Fix the last commit's message or add a forgotten file", '`git commit --amend`', 'No'],
                ['Undo the last commit but keep its changes', '`git reset --soft HEAD~1`', 'No'],
                ['Undo a commit that is already shared', '`git revert <commit>`', 'No, it adds a new commit'],
                ['Put work aside to switch tasks', '`git stash` then `git stash pop`', 'No'],
                ['Make everything match the last commit', '`git reset --hard`', 'Yes, all uncommitted work'],
              ],
            },
            { kind: 'h', text: 'Fixing the last commit' },
            {
              kind: 'code',
              lang: 'bash',
              code: `# Forgot to add a file, or made a typo in the message?
git add README.md
git commit --amend -m "Add backup script with README"

# Committed too early? Take the commit back, keep the changes staged
git reset --soft HEAD~1`,
              caption: '`HEAD~1` means "one commit before the current one".',
            },
            {
              kind: 'p',
              text: '`--amend` and `reset` **rewrite history**: they replace commits with new ones. That is fine for commits that only exist on your computer. Once commits are pushed and others may have them, use `git revert` instead, which adds a new commit that does the opposite of an old one and leaves history intact.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `git log --oneline
# 3f2a9c1 Delete old archives after 14 days
# 8b71d0e Add backup script
git revert 3f2a9c1        # opens your editor with the message: Revert "Delete old archives after 14 days"`,
            },
            { kind: 'h', text: 'Getting lost work back' },
            {
              kind: 'p',
              text: 'Git keeps a private diary of where `HEAD` has been, called the **reflog**. Even after a bad `reset --hard` or a deleted branch, the commits are usually still there for a while, just without a label.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `git reflog
# 8b71d0e HEAD@{0}: reset: moving to HEAD~1
# 3f2a9c1 HEAD@{1}: commit: Delete old archives after 14 days

git branch rescue 3f2a9c1   # put a label back on the "lost" commit
git switch rescue`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'The reflog only remembers commits. Edits that were never committed or stashed are gone after `git restore` or `git reset --hard`. When in doubt, commit or `git stash` first; you can always tidy up later.',
            },
            { kind: 'h', text: 'Tidying history before you share it' },
            {
              kind: 'p',
              text: 'Before pushing a branch, you may want to combine "fix typo" commits into the commit they fix. `git rebase -i HEAD~3` opens your last three commits in an editor; change `pick` to `squash` (or `fixup`) on a line to fold that commit into the one above it, then save and close. Use it only on commits you have not shared yet.',
            },
            {
              kind: 'list',
              items: [
                '`git stash` saves uncommitted changes and cleans the working tree; `git stash list` shows saved stashes; `git stash pop` brings the latest back.',
                '`git restore --source=HEAD~2 file` brings back a file as it was two commits ago, without touching anything else.',
                '`git log -p file` shows every change to one file, which helps you find the version you want.',
              ],
            },
          ],
          takeaways: [
            '`git restore` discards edits; `git restore --staged` only unstages.',
            '`--amend` and `reset` rewrite history: fine locally, not for shared commits.',
            '`git revert` safely undoes a shared commit with a new commit.',
            '`git reflog` finds commits that seem lost.',
          ],
          exercise: {
            title: 'A repository with a clean history (module project)',
            steps: [
              'Stage a file by mistake and unstage it with `git restore --staged`.',
              'Make a commit with a typo in the message and fix it with `git commit --amend`.',
              'Commit a change, undo it with `git reset --hard HEAD~1`, then find it in `git reflog` and recover it on a branch.',
              'Make three small "wip" commits on a branch and squash them into one with `git rebase -i`, then merge into `main`.',
              'Finish with `git log --oneline --graph`: every commit on `main` should have a clear message and do one thing.',
            ],
          },
          quiz: [
            {
              question:
                'You pushed a commit that broke something, and teammates have pulled it. How should you undo it?',
              options: [
                '`git reset --hard HEAD~1` and force-push',
                '`git commit --amend`',
                'Delete the repository and push again',
                '`git revert` the commit and push',
              ],
              answer: 3,
              explain: "Revert adds a new commit that undoes the change, so nobody else's history is rewritten.",
            },
            {
              question: 'Which command can lose uncommitted work for good?',
              options: ['`git stash`', '`git reset --hard`', '`git restore --staged file`'],
              answer: 1,
              explain:
                '`reset --hard` overwrites the working tree. Uncommitted changes are not in the reflog, so they cannot be recovered.',
            },
          ],
        },
      ],
    },

    // Module 4: Git with others
    {
      lessons: [
        {
          title: 'Sharing work on GitHub',
          minutes: 30,
          summary:
            'Connect your computer to GitHub, push a local repository to it, and keep copies in sync with fetch, pull and push.',
          body: [
            {
              kind: 'p',
              text: 'So far your history lives only on your computer. A **remote** is another copy of the repository somewhere else, usually on a hosting service such as GitHub. Pushing to it gives you an off-site backup, and it is how you share work with other people.',
            },
            { kind: 'h', text: 'Sign in with an SSH key' },
            {
              kind: 'p',
              text: 'GitHub needs to know the pushes really come from you. An SSH key is a pair of files: the **private** key stays on your computer, and you give GitHub the **public** key.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `ssh-keygen -t ed25519 -C "sam@example.com"   # press Enter to accept the default file; choose a passphrase
cat ~/.ssh/id_ed25519.pub                    # copy this line
# On GitHub: Settings > SSH and GPG keys > New SSH key, paste it, save.
ssh -T git@github.com                        # should greet you by your username`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Never share or upload the file without `.pub` (`id_ed25519`). It is your private key; anyone who has it can push as you.',
            },
            { kind: 'h', text: 'Push an existing repository' },
            {
              kind: 'p',
              text: 'On GitHub, create a new **empty** repository (no README, no license), for example `scripts`. GitHub then shows its address. Connect your local repository to it and push:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `cd ~/practice/scripts
git remote add origin git@github.com:YOUR-USERNAME/scripts.git
git remote -v                  # check the address
git push -u origin main        # upload main; -u remembers origin/main as its upstream
git push                       # later pushes need no arguments`,
              caption: '`origin` is just the conventional name for "the main remote".',
            },
            {
              kind: 'p',
              text: 'Working with a friend on the same repository? The owner can invite them under **Settings > Collaborators**, after which they can push branches directly. For people outside your team, forks and pull requests (the next lesson) are the usual route.',
            },
            { kind: 'h', text: 'Cloning and staying in sync' },
            {
              kind: 'code',
              lang: 'bash',
              code: `git clone git@github.com:YOUR-USERNAME/scripts.git   # full copy, with history
cd scripts

git fetch               # download new commits, change none of your files
git status              # "Your branch is behind 'origin/main' by 2 commits"
git pull                # fetch, then merge origin/main into your main
git push                # upload your new commits`,
            },
            {
              kind: 'table',
              head: ['Command', 'Direction', 'Changes your files?'],
              rows: [
                ['`git fetch`', 'GitHub to you', 'No, it only updates `origin/main`'],
                ['`git pull`', 'GitHub to you', 'Yes, it merges the new commits'],
                ['`git push`', 'You to GitHub', 'No local changes; updates the remote'],
              ],
            },
            {
              kind: 'p',
              text: '`origin/main` is a **remote-tracking branch**: your computer\'s memory of where `main` was on GitHub at the last fetch. If `git push` is rejected with "fetch first", someone pushed before you. Run `git pull`, fix any conflict, and push again. Never reach for `--force` to make the error go away on a shared branch; it deletes other people\'s commits from the remote.',
            },
            {
              kind: 'list',
              items: [
                'Add a `README.md` that explains what the repository is and how to use it; GitHub shows it on the front page.',
                'Push at the end of every working session, so the remote is also your backup.',
                "Prefer HTTPS to SSH? Install GitHub's `gh` command-line tool and run `gh auth login`; it sets up credentials for you.",
              ],
            },
            {
              kind: 'p',
              text: 'The free, hands-on courses at [GitHub Skills](https://skills.github.com/) run inside real repositories and are a good way to practise this module.',
            },
          ],
          takeaways: [
            'A remote is another copy of the repository; `origin` is the usual name.',
            'SSH keys prove who you are; only the `.pub` file is shared.',
            '`git push -u origin main` publishes a branch and remembers where it goes.',
            '`fetch` downloads, `pull` downloads and merges, `push` uploads.',
          ],
          exercise: {
            title: 'Put your scripts on GitHub',
            steps: [
              'Create a GitHub account if you do not have one, and add an SSH key. Confirm with `ssh -T git@github.com`.',
              'Create an empty `scripts` repository on GitHub and push your local repository to it.',
              'Add a `README.md` describing `organize.sh` and `backup.sh`, commit and push it.',
              'Clone the repository into a second folder (`~/practice/scripts-clone`), make a commit there and push.',
              'Go back to the original folder, run `git fetch` and `git status`, then `git pull` and check the new commit arrived.',
            ],
          },
          quiz: [
            {
              question: 'What does `git fetch` do?',
              options: [
                'Uploads your commits',
                'Downloads new commits and merges them into your branch',
                'Downloads new commits without changing your files or branches',
                'Deletes your local changes',
              ],
              answer: 2,
              explain: 'Fetch only updates remote-tracking branches like `origin/main`. `git pull` also merges.',
            },
            {
              question: "Which file do you paste into GitHub's SSH key settings?",
              options: ['`~/.ssh/id_ed25519.pub`', '`~/.ssh/id_ed25519`', '`~/.gitconfig`'],
              answer: 0,
              explain: 'The `.pub` file is the public key. The private key never leaves your computer.',
            },
          ],
        },
        {
          title: 'Pull requests and reviews',
          minutes: 30,
          summary:
            "Propose changes with a pull request, review someone else's work kindly and usefully, and update a pull request after feedback.",
          body: [
            {
              kind: 'p',
              text: 'On a team, nobody pushes straight to `main`. Instead you push a branch and open a **pull request** (PR): a page on GitHub that shows your changes, explains them, runs automated checks, and lets others comment before anything is merged. It is the main way people collaborate on code.',
            },
            { kind: 'h', text: 'The pull request workflow' },
            {
              kind: 'list',
              ordered: true,
              items: [
                'Get the latest `main`: `git switch main && git pull`.',
                'Create a branch for one change: `git switch -c fix-backup-spaces`.',
                'Commit your work in small, clear commits.',
                'Push the branch: `git push -u origin fix-backup-spaces`. Git prints a link to open a PR.',
                'Open the PR on GitHub, describe it, and ask for a reviewer.',
                'Address feedback by committing on the same branch and pushing again; the PR updates itself.',
                'When it is approved and checks pass, merge it on GitHub, delete the branch, and pull `main` locally.',
              ],
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `git switch main && git pull
git switch -c fix-backup-spaces
# ... edit backup.sh ...
git commit -am "Quote paths so folders with spaces back up correctly"
git push -u origin fix-backup-spaces

# optional, with GitHub's gh tool:
gh pr create --fill`,
            },
            { kind: 'h', text: 'Forks: contributing without write access' },
            {
              kind: 'p',
              text: 'If you cannot push to a repository, **fork** it: GitHub makes a copy under your account. Clone your fork, push branches to it, and open the PR from your fork to the original. Keep your fork up to date by adding the original as a second remote, usually called `upstream`:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `git clone git@github.com:YOUR-USERNAME/their-project.git
cd their-project
git remote add upstream git@github.com:FRIEND-USERNAME/their-project.git

git fetch upstream
git switch main
git merge upstream/main      # bring in the latest from the original
git push                     # update your fork's main`,
            },
            { kind: 'h', text: 'Writing a PR people want to review' },
            {
              kind: 'list',
              items: [
                '**Small**: one purpose per PR. A short PR gets a careful review quickly; a huge one gets skimmed.',
                '**A clear title** that says what it does: "Quote paths in backup.sh".',
                '**A description** with what changed, why, and how to test it. Screenshots help for anything visual.',
                '**Review your own diff first** in the "Files changed" tab. You will catch leftovers and typos before anyone else does.',
              ],
            },
            { kind: 'h', text: 'Reviewing well' },
            {
              kind: 'p',
              text: 'A review is a conversation about the code, not a verdict on the person. In "Files changed" you can comment on any line, then finish with **Comment**, **Approve** or **Request changes**.',
            },
            {
              kind: 'list',
              items: [
                'Check that it does what the description says. Pull the branch and try it if you can: `git fetch origin` then `git switch fix-backup-spaces`.',
                'Ask questions instead of giving orders: "What happens if the folder is empty?" invites a better answer than "This is wrong".',
                'Separate must-fix problems from small preferences; many teams prefix the latter with "nit:".',
                'Say what is good, too. It tells the author what to keep doing.',
              ],
            },
            {
              kind: 'table',
              head: ['Merge button option', 'Result on `main`'],
              rows: [
                ['Create a merge commit', 'All branch commits plus a merge commit'],
                ['Squash and merge', 'One new commit containing the whole change'],
                ['Rebase and merge', 'The branch commits replayed one by one, no merge commit'],
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Write "Closes #12" in the PR description to link it to issue 12; GitHub closes the issue automatically when the PR is merged into the default branch.',
            },
          ],
          takeaways: [
            'Work on a branch, push it, and open a pull request instead of pushing to `main`.',
            'Fork when you cannot push; keep the fork current with an `upstream` remote.',
            'Small PRs with clear descriptions get better reviews.',
            'Review with questions and specifics, and update a PR by pushing to its branch.',
          ],
          exercise: {
            title: 'Open and review a pull request',
            steps: [
              'In your `scripts` repository, create a branch, improve the README, push it and open a PR.',
              'Write a description with "What", "Why" and "How to test" sections.',
              'Review your own PR in "Files changed" and leave at least one line comment.',
              'Push one more commit to the branch and see the PR update.',
              'Merge with "Squash and merge", delete the branch on GitHub, then run `git switch main && git pull` and `git branch -d` locally.',
            ],
          },
          quiz: [
            {
              question: 'A reviewer asks for changes to your open PR. How do you update it?',
              options: [
                'Close it and open a new PR',
                'Email the new files to the reviewer',
                'Commit on the same branch and push; the PR updates automatically',
              ],
              answer: 2,
              explain: 'A PR follows its branch. New commits pushed to it appear in the PR right away.',
            },
            {
              question: 'Why add a remote called `upstream` when working from a fork?',
              options: [
                'To fetch new changes from the original repository',
                'GitHub requires two remotes for every repository',
                'To push directly to the original repository',
                'To delete your fork later',
              ],
              answer: 0,
              explain:
                '`origin` points at your fork; `upstream` points at the original, so you can fetch and merge its latest work.',
            },
          ],
        },
        {
          title: 'Resolving conflicts',
          minutes: 30,
          summary:
            'Understand why merge conflicts happen, read conflict markers, resolve them calmly, and keep conflicts rare.',
          body: [
            {
              kind: 'p',
              text: 'A **conflict** happens when two branches changed the same lines of the same file, or one changed a file the other deleted, and Git cannot know which version you want. It is not an error and nothing is lost; Git simply stops and asks you to decide.',
            },
            { kind: 'h', text: 'Make a conflict on purpose' },
            {
              kind: 'p',
              text: 'The best way to stop fearing conflicts is to cause one in a safe place:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `mkdir ~/practice/conflict && cd ~/practice/conflict
git init
echo "Backups run at 02:30." > README.md
git add README.md && git commit -m "Add README"

git switch -c night
echo "Backups run at 03:00." > README.md
git commit -am "Move backups to 03:00"

git switch main
echo "Backups run at 01:00." > README.md
git commit -am "Move backups to 01:00"

git merge night
# CONFLICT (content): Merge conflict in README.md
# Automatic merge failed; fix conflicts and then commit the result.`,
            },
            { kind: 'h', text: 'Reading the markers' },
            {
              kind: 'p',
              text: '`git status` lists the file under "Unmerged paths". Open it and you will see both versions side by side:',
            },
            {
              kind: 'code',
              lang: 'text',
              code: `<<<<<<< HEAD
Backups run at 01:00.
=======
Backups run at 03:00.
>>>>>>> night`,
            },
            {
              kind: 'list',
              items: [
                "Between `<<<<<<< HEAD` and `=======` is your current branch's version (here, `main`).",
                "Between `=======` and `>>>>>>> night` is the incoming branch's version.",
                'Lines outside the markers merged cleanly and need no attention.',
              ],
            },
            { kind: 'h', text: 'Resolving it' },
            {
              kind: 'list',
              ordered: true,
              items: [
                'Edit the file into the version you actually want: keep one side, the other, or a mix of both. Talk to the other author if you are not sure.',
                'Delete **all** the marker lines (`<<<<<<<`, `=======`, `>>>>>>>`).',
                'Stage the file with `git add README.md` to tell Git it is resolved.',
                'Finish with `git commit` (Git suggests a merge message) and check the result with `git log --oneline --graph`.',
              ],
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `git status                     # which files still conflict?
git diff                       # show the conflicts
git checkout --ours README.md  # keep your side for this file, or --theirs for the other
git add README.md
git commit                     # complete the merge

git merge --abort              # changed your mind? go back to before the merge`,
            },
            {
              kind: 'p',
              text: 'If you were running `git rebase` rather than `git merge`, the steps are the same except for the end: `git add` the file, then `git rebase --continue` (or `git rebase --abort` to give up). During a rebase, "ours" and "theirs" are swapped compared with a merge, so read the markers rather than trusting the names.',
            },
            { kind: 'h', text: 'Other kinds of conflict' },
            {
              kind: 'list',
              items: [
                '**Modify/delete**: one side edited a file the other deleted. Decide whether it should exist, then `git add file` to keep it or `git rm file` to delete it.',
                '**Binary files** such as images cannot be merged line by line. Pick one side with `git checkout --ours` or `--theirs`, then `git add`.',
                '**Several files**: resolve them one at a time; `git status` keeps a list of what is still unmerged, and `git diff --check` warns about leftover markers.',
              ],
            },
            { kind: 'h', text: 'Conflicts in a pull request' },
            {
              kind: 'p',
              text: 'When GitHub says a PR "has conflicts that must be resolved", `main` moved on after you branched. Resolve it locally on your branch, then push:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `git switch fix-backup-spaces
git fetch origin
git merge origin/main          # conflicts appear here; resolve them as above
git add backup.sh
git commit
git push                       # the PR becomes mergeable again`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Conflicts stay small when branches stay short. Pull `main` often, keep PRs focused, and avoid reformatting whole files in the same PR as a real change. After resolving, always run the code or tests: a conflict-free merge can still be wrong.',
            },
          ],
          takeaways: [
            'Conflicts happen when both sides changed the same lines; nothing is lost.',
            'Edit the file to the version you want and remove every marker.',
            '`git add` marks a file as resolved; `git commit` finishes the merge.',
            '`git merge --abort` takes you back to before the merge.',
          ],
          exercise: {
            title: "Contribute a change to a friend's repository (module project)",
            steps: [
              'Ask a friend (or use a second GitHub account) for a small repository, fork it and clone your fork.',
              'Add `upstream`, create a branch, make a useful change such as fixing the README, and open a PR to the original.',
              'Ask your friend to change the same lines on their `main` before merging, so your PR shows a conflict.',
              'Fetch `upstream`, merge `upstream/main` into your branch, resolve the conflict, and push.',
              'Respond to their review with one more commit, and celebrate when they merge it.',
            ],
          },
          quiz: [
            {
              question: 'You have edited a conflicted file and removed the markers. What tells Git it is resolved?',
              options: ['Saving the file', '`git add` on the file', '`git push`', '`git merge --abort`'],
              answer: 1,
              explain: 'Staging the file marks the conflict as resolved; then `git commit` completes the merge.',
            },
            {
              question: 'In a merge conflict, what is between `<<<<<<< HEAD` and `=======`?',
              options: [
                'The version from the branch being merged in',
                'The original version before both changes',
                "Git's suggested resolution",
                'The version from the branch you are on',
              ],
              answer: 3,
              explain:
                '`HEAD` is your current branch, so the top part is your side; the bottom part comes from the other branch.',
            },
          ],
        },
      ],
    },
  ],
};

export default content;
