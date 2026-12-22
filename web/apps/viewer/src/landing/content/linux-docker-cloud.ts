import type { CourseContent } from '../lesson-types.ts';

const content: CourseContent = {
  slug: 'linux-docker-cloud',
  modules: [
    {
      lessons: [
        {
          title: 'Users and permissions',
          minutes: 25,
          summary:
            'Learn how Linux decides who may read, change or run a file, and how to manage users, groups and sudo safely.',
          body: [
            {
              kind: 'p',
              text: 'Every file and every running program on a Linux machine belongs to a user. Before you install anything on a server, you need to understand who those users are and what they are allowed to do, because almost every "permission denied" error and many security mistakes come back to this one idea. In this lesson you will use an Ubuntu or Debian machine. A virtual machine, a spare laptop or a cheap cloud server all work.',
            },
            { kind: 'h', text: 'Users, groups and root' },
            {
              kind: 'p',
              text: 'A **user** is an identity with a name and a numeric ID (UID). A **group** is a named set of users with its own ID (GID). Each user has one primary group and can belong to any number of extra groups. The special user `root` (UID 0) can do anything, which is exactly why you should not work as root day to day.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `whoami                 # your user name
id                     # your UID, GID and all your groups
getent passwd alice    # one line from the user database
getent group sudo      # who is in the sudo group`,
            },
            {
              kind: 'p',
              text: 'On Ubuntu and Debian you create users with `adduser`, a friendly wrapper that also creates a home directory and asks for a password. To give a user administrator rights, add them to the `sudo` group. They then run single commands as root with `sudo` and must type their own password.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `sudo adduser alice              # create the user and /home/alice
sudo usermod -aG sudo alice     # add alice to the sudo group (-a = append!)
sudo deluser --remove-home bob  # remove a user and their home directory`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: "Always use `-aG` with `usermod`. Without `-a`, the `-G` option replaces all of the user's extra groups instead of adding one, which can lock someone out of `sudo`.",
            },
            { kind: 'h', text: 'Reading permission bits' },
            {
              kind: 'p',
              text: 'Run `ls -l` and you will see a line like `-rwxr-x--- 1 alice devs 4096 notes.sh`. The first character is the file type (`-` for a file, `d` for a directory). Then come three groups of three letters: permissions for the **owner**, for the **group**, and for **everyone else**.',
            },
            {
              kind: 'table',
              head: ['Letter', 'On a file', 'On a directory', 'Number'],
              rows: [
                ['r', 'Read the contents', 'List the names inside', '4'],
                ['w', 'Change the contents', 'Create, delete or rename entries', '2'],
                ['x', 'Run it as a program', 'Enter it with `cd` and reach files inside', '1'],
              ],
            },
            {
              kind: 'p',
              text: 'Add the numbers for each group to get the octal form. `rwx` is 4+2+1 = 7, `r-x` is 5, `r--` is 4. So `rwxr-x---` is `750`: the owner can do everything, the group can read and run, others get nothing.',
            },
            { kind: 'h', text: 'Changing permissions and owners' },
            {
              kind: 'code',
              lang: 'bash',
              code: `chmod 640 config.env          # owner rw, group r, others nothing
chmod u+x deploy.sh           # add execute for the owner only
chmod -R g+w shared/          # add group write, recursively
sudo chown alice:devs report.txt   # change owner and group
sudo chgrp -R devs /srv/app        # change only the group`,
            },
            {
              kind: 'p',
              text: 'Two rules keep you out of trouble. First, give the smallest permission that works: a config file with secrets should usually be `600` or `640`, never `777`. Second, if something fails with "permission denied", look at **who** the program runs as and **what** the file allows, instead of reaching for `chmod 777`.',
            },
            {
              kind: 'p',
              text: 'A shared folder for a team is a common pattern. Create a group, make it own the folder, and set the setgid bit (`g+s`) on the directory so new files inherit the group automatically:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `sudo groupadd devs
sudo usermod -aG devs alice
sudo mkdir -p /srv/shared
sudo chown root:devs /srv/shared
sudo chmod 2775 /srv/shared    # 2 = setgid, 775 = rwxrwxr-x`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Group changes apply at the next login. After `usermod -aG`, log out and back in (or run `newgrp devs`) before you test.',
            },
            { kind: 'h', text: 'Using sudo well' },
            {
              kind: 'p',
              text: '`sudo` runs one command as root and records it in the system log. Prefer `sudo command` over opening a root shell with `sudo -i`, so you stay aware of which commands are privileged. To edit files that root owns, `sudoedit /etc/hosts` is safer than `sudo nano`, because your editor runs as you and only the final save is privileged. Edit sudo rules only with `sudo visudo`, which checks the syntax before saving so a typo cannot break `sudo` for everyone.',
            },
            {
              kind: 'p',
              text: 'You can learn much more about permissions in [The Linux Command Line](https://linuxcommand.org/tlcl.php), which has a full chapter on the topic.',
            },
          ],
          takeaways: [
            'Every file has an owner, a group and permissions for owner, group and others.',
            'r=4, w=2, x=1; add them per group to get modes like 640 or 750.',
            'Work as a normal user and use sudo for single admin commands.',
            'Use usermod -aG to add groups; plain -G replaces them.',
            'Never fix a permission error with chmod 777.',
          ],
          exercise: {
            title: 'Create an admin user and a shared folder',
            steps: [
              'Create a user named `deploy` with `adduser` and add it to the `sudo` group.',
              'Log in as `deploy` and confirm with `id` and `sudo whoami` (it should print `root`).',
              'Create a group `devs`, add `deploy` to it, and create `/srv/shared` owned by `root:devs` with mode `2775`.',
              'Create a file inside `/srv/shared` and check with `ls -l` that its group is `devs`.',
              'Write a file `secret.txt` in your home directory and set it to `600`. Try to read it as another user and note the error.',
            ],
          },
          quiz: [
            {
              question: 'What does the mode 640 mean for a file?',
              options: [
                'Everyone can read and write it',
                'Owner can read and write, group can read, others have no access',
                'Owner can read, group can write, others can run it',
                'Only root can open it',
              ],
              answer: 1,
              explain: '6 is r+w for the owner, 4 is r for the group, and 0 gives others nothing.',
            },
            {
              question: 'Why should you run `usermod -aG sudo alice` instead of `usermod -G sudo alice`?',
              options: [
                'Without -a, alice loses all her other extra groups',
                '-a makes the change permanent',
                '-G alone creates a new group',
              ],
              answer: 0,
              explain:
                '-G sets the full list of extra groups; -a appends to the existing list instead of replacing it.',
            },
          ],
        },
        {
          title: 'Processes and services',
          minutes: 25,
          summary:
            'See what is running on a machine, stop misbehaving programs, and use systemd to run your own app as a service that starts on boot.',
          body: [
            {
              kind: 'p',
              text: 'A **process** is a running program. Your shell is a process, every command you start is a process, and a web server is one or more long-lived processes. On a server you need to answer three questions quickly: what is running, what is using resources, and how do I make my app keep running after I log out or the machine reboots? This lesson answers all three.',
            },
            { kind: 'h', text: 'Looking at processes' },
            {
              kind: 'p',
              text: 'Every process has a process ID (PID), an owner, and a parent. These commands show them:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `ps aux                 # every process, with user, CPU and memory
ps aux | grep nginx    # find processes by name
pgrep -a node          # PIDs and command lines matching "node"
top                    # live view; press q to quit
free -h                # memory in human units
df -h                  # disk space per filesystem`,
            },
            {
              kind: 'p',
              text: 'In `top`, watch the load average and the `%CPU` and `%MEM` columns. Many people install `htop`, a friendlier version (`sudo apt install htop`).',
            },
            { kind: 'h', text: 'Signals: stopping programs' },
            {
              kind: 'p',
              text: 'You stop a process by sending it a **signal**. `SIGTERM` (15) politely asks it to exit, letting it close files and finish requests. `SIGKILL` (9) ends it immediately and cannot be caught, so data may be lost. Always try `SIGTERM` first.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `kill 4321          # send SIGTERM to PID 4321
kill -9 4321       # SIGKILL, only if it refuses to stop
pkill -f "node server.js"   # signal by matching the command line`,
            },
            {
              kind: 'p',
              text: 'Processes you start in a terminal usually die when you close it. You could use `nohup` or `tmux`, but on a server the right tool for long-running programs is the service manager.',
            },
            { kind: 'h', text: 'systemd and systemctl' },
            {
              kind: 'p',
              text: 'Ubuntu and Debian use **systemd** as the first process (PID 1). It starts services at boot, restarts them if they crash, and collects their logs. You control it with `systemctl`.',
            },
            {
              kind: 'table',
              head: ['Command', 'What it does'],
              rows: [
                ['`systemctl status nginx`', 'Shows whether it runs, its PID and the last log lines'],
                ['`sudo systemctl start nginx`', 'Starts it now'],
                ['`sudo systemctl stop nginx`', 'Stops it now'],
                ['`sudo systemctl restart nginx`', 'Stops and starts it'],
                ['`sudo systemctl reload nginx`', 'Rereads config without dropping connections (if supported)'],
                ['`sudo systemctl enable --now nginx`', 'Starts at boot, and also starts it now'],
                ['`systemctl list-units --type=service --state=failed`', 'Lists services that failed'],
              ],
            },
            { kind: 'h', text: 'Writing your own service' },
            {
              kind: 'p',
              text: 'Suppose you have a small Node.js app in `/srv/hello` that listens on port 3000. Create a dedicated system user with no login shell, so a bug in the app cannot touch the rest of the system, then describe the service in a **unit file**.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `sudo adduser --system --group --no-create-home hello
sudo chown -R hello:hello /srv/hello`,
            },
            {
              kind: 'code',
              lang: 'text',
              caption: '/etc/systemd/system/hello.service',
              code: `[Unit]
Description=Hello web app
After=network.target

[Service]
User=hello
Group=hello
WorkingDirectory=/srv/hello
ExecStart=/usr/bin/node server.js
Environment=PORT=3000
Restart=on-failure
RestartSec=3

[Install]
WantedBy=multi-user.target`,
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `sudo systemctl daemon-reload        # reload unit files after any change
sudo systemctl enable --now hello
systemctl status hello
curl http://localhost:3000`,
            },
            {
              kind: 'p',
              text: '`Restart=on-failure` brings the app back if it crashes. `WantedBy=multi-user.target` is what `enable` hooks into so the service starts at boot. Check that the path in `ExecStart` is right with `which node`; systemd needs an absolute path.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Changed the unit file but nothing happened? You probably forgot `sudo systemctl daemon-reload`. systemd caches unit files until you ask it to reread them.',
            },
          ],
          takeaways: [
            'ps, pgrep and top show what is running and what it costs.',
            'Send SIGTERM first; use SIGKILL only when a process will not stop.',
            'systemd runs services, restarts them on failure and starts them at boot.',
            'Run each app as its own unprivileged system user.',
            'Run systemctl daemon-reload after editing a unit file.',
          ],
          exercise: {
            title: 'Run a small app as a systemd service',
            steps: [
              'Write a tiny web app (for example `python3 -m http.server 8000` in a folder with an `index.html`).',
              'Create a system user for it and a unit file in `/etc/systemd/system/` that runs it as that user.',
              'Enable and start it with `systemctl enable --now`, then check `systemctl status` and `curl localhost:8000`.',
              'Find its PID with `pgrep -a`, kill it with `kill -9`, and confirm systemd restarted it.',
              'Reboot the machine and confirm the service started on its own.',
            ],
          },
          quiz: [
            {
              question: 'Which signal should you try first to stop a process cleanly?',
              options: ['SIGKILL (9)', 'SIGSTOP (19)', 'SIGTERM (15)'],
              answer: 2,
              explain: 'SIGTERM lets the program clean up and exit; SIGKILL cannot be caught and may lose data.',
            },
            {
              question: 'What does `systemctl enable --now hello` do?',
              options: [
                'Only starts the service until the next reboot',
                'Makes the service start at boot and starts it right away',
                'Reloads all unit files',
                'Installs the hello package',
              ],
              answer: 1,
              explain: 'enable links the unit into its boot target, and --now also starts it immediately.',
            },
          ],
        },
        {
          title: 'Packages and logs',
          minutes: 25,
          summary:
            'Install and update software with apt, then find out what went wrong by reading logs with journalctl and the files in /var/log.',
          body: [
            {
              kind: 'p',
              text: 'Most of the software on a Debian or Ubuntu server comes from **packages**: signed archives that the package manager downloads, installs, and later updates. When something breaks, the answer is almost always in a **log**. Knowing both tools well turns a mysterious server into one you can reason about.',
            },
            { kind: 'h', text: 'Working with apt' },
            {
              kind: 'p',
              text: '`apt` reads a list of repositories, downloads an index of available packages, and resolves dependencies for you. Always refresh the index before installing.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `sudo apt update                # refresh the package index
apt list --upgradable          # see what can be upgraded
sudo apt upgrade               # install available upgrades
sudo apt install nginx curl    # install packages
apt search htop                # search by name and description
apt show nginx                 # version, size, dependencies
sudo apt remove nginx          # remove, keep config files
sudo apt purge nginx           # remove including config files
sudo apt autoremove            # remove dependencies nobody needs now`,
            },
            {
              kind: 'p',
              text: 'To see what files a package installed, run `dpkg -L nginx`. To find which package owns a file, run `dpkg -S /usr/sbin/nginx`. These two commands answer "where did this come from?" in seconds.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: "Be careful with install scripts piped from the internet (`curl ... | sudo bash`). Prefer the distribution packages or the vendor's official apt repository, so updates arrive through `apt` like everything else.",
            },
            {
              kind: 'p',
              text: "Some software publishes its own apt repository with a signing key, for example Docker. The vendor's docs give you the exact lines to add a file under `/etc/apt/sources.list.d/` and the key under `/etc/apt/keyrings/`. After that, `apt update` and `apt install` work as usual. The [Docker get started guide](https://docs.docker.com/get-started/) links to the install steps for Ubuntu and Debian.",
            },
            { kind: 'h', text: 'Reading the journal' },
            {
              kind: 'p',
              text: 'systemd collects the output of every service and the kernel into the **journal**. You read it with `journalctl`. These are the options you will use every day:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `journalctl -u nginx              # all logs for one service
journalctl -u nginx -f           # follow new lines live (like tail -f)
journalctl -u hello --since "1 hour ago"
journalctl -u hello -n 50        # last 50 lines
journalctl -p err -b             # errors and worse since this boot
journalctl -k                    # kernel messages
journalctl --disk-usage          # how much space the journal uses`,
            },
            {
              kind: 'p',
              text: 'When a service will not start, run `systemctl status name` first: it shows the last few log lines. If that is not enough, `journalctl -u name -n 100 --no-pager` usually shows the real error, such as a missing file, a port already in use or a typo in the config.',
            },
            { kind: 'h', text: 'Classic log files' },
            {
              kind: 'p',
              text: 'Many programs still write plain text files under `/var/log`. Some useful ones:',
            },
            {
              kind: 'table',
              head: ['File', 'What is in it'],
              rows: [
                ['`/var/log/auth.log`', 'Logins, sudo use and SSH attempts (Debian/Ubuntu)'],
                ['`/var/log/syslog`', 'General system messages, if rsyslog is installed'],
                ['`/var/log/nginx/access.log`', 'Every HTTP request nginx served'],
                ['`/var/log/nginx/error.log`', 'nginx errors and upstream failures'],
                ['`/var/log/apt/history.log`', 'Every package install and upgrade'],
              ],
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `sudo tail -f /var/log/nginx/error.log
sudo grep "Failed password" /var/log/auth.log | tail
sudo less /var/log/apt/history.log    # / to search, q to quit`,
            },
            {
              kind: 'p',
              text: 'Log files would fill the disk if nothing cleaned them up. The `logrotate` tool runs daily, renames old logs (`access.log.1`, `access.log.2.gz`) and deletes the oldest. The journal has its own size limit, which you can change with `SystemMaxUse=` in `/etc/systemd/journald.conf`.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Make a habit of reading logs before searching the web. The exact error line is also the best search query.',
            },
          ],
          takeaways: [
            'Run apt update before apt install or apt upgrade.',
            'dpkg -L and dpkg -S tell you what a package installed and who owns a file.',
            "journalctl -u name shows a service's logs; add -f to follow them.",
            'Classic logs live in /var/log, and logrotate keeps them from filling the disk.',
          ],
          exercise: {
            title: 'Install nginx and follow its logs',
            steps: [
              'Run `sudo apt update` and install `nginx` and `htop`.',
              'Check `systemctl status nginx` and open `http://localhost` with `curl`.',
              'In a second terminal run `sudo tail -f /var/log/nginx/access.log`, then make a few requests and watch them appear.',
              'Request a page that does not exist and find the 404 line in the access log.',
              'Use `journalctl -p err -b` to list any errors since boot and write down one you do not understand.',
              'Write a short README for your machine listing the users, services and packages you set up so far.',
            ],
          },
          quiz: [
            {
              question:
                'You edited nothing, but `apt install foo` says the package cannot be found. What should you try first?',
              options: ['sudo apt update', 'sudo apt purge foo', 'Reboot the server', 'sudo apt autoremove'],
              answer: 0,
              explain: 'apt install uses the local package index; apt update refreshes it from the repositories.',
            },
            {
              question: 'Which command shows the live logs of the service named hello?',
              options: ['tail hello.service', 'systemctl logs hello', 'journalctl -u hello -f', 'dmesg hello'],
              answer: 2,
              explain: '-u selects the unit and -f follows new entries as they arrive.',
            },
          ],
        },
      ],
    },
    {
      lessons: [
        {
          title: 'Images and containers',
          minutes: 20,
          summary:
            'Understand what a container really is, how it differs from an image and a virtual machine, and how to run, inspect and clean up containers.',
          body: [
            {
              kind: 'p',
              text: '"It works on my machine" is one of the oldest problems in software. Containers solve it by packaging an app together with everything it needs, such as the runtime, libraries and system files, so it runs the same way on your laptop, a test server and production. Docker is the most common tool for building and running them.',
            },
            { kind: 'h', text: 'Images, containers and VMs' },
            {
              kind: 'p',
              text: 'An **image** is a read-only template: a stack of filesystem layers plus some settings, such as which command to run. A **container** is a running (or stopped) instance of an image with its own thin writable layer on top. One image can start many containers, just as one program file can start many processes.',
            },
            {
              kind: 'p',
              text: 'A container is not a virtual machine. A VM emulates hardware and boots its own kernel. A container is an ordinary process on the host that the Linux kernel isolates with **namespaces** (its own view of processes, network and files) and limits with **cgroups** (CPU and memory). That is why containers start in under a second and use little memory.',
            },
            {
              kind: 'table',
              head: ['', 'Container', 'Virtual machine'],
              rows: [
                ['Kernel', 'Shares the host kernel', 'Has its own kernel'],
                ['Start time', 'Usually under a second', 'Often tens of seconds'],
                ['Size', 'Megabytes', 'Gigabytes'],
                ['Isolation', 'Process-level, good', 'Hardware-level, stronger'],
              ],
            },
            { kind: 'h', text: 'Running your first containers' },
            {
              kind: 'p',
              text: "Install Docker Engine on Linux (or Docker Desktop on a laptop) by following [Docker's get started guide](https://docs.docker.com/get-started/). Then try:",
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `docker run hello-world                     # pull and run a test image
docker run -it --rm ubuntu:24.04 bash      # a throwaway Ubuntu shell
docker run -d --name web -p 8080:80 nginx:stable   # nginx in the background
curl http://localhost:8080`,
            },
            {
              kind: 'p',
              text: 'The flags matter. `-d` runs in the background (detached). `-it` gives you an interactive terminal. `--rm` deletes the container when it exits. `--name` gives it a readable name. `-p 8080:80` publishes port 80 inside the container on port 8080 of the host: the format is always **host:container**.',
            },
            {
              kind: 'p',
              text: 'An image name has the form `registry/repository:tag`. `nginx:stable` means the `nginx` repository on Docker Hub with the tag `stable`. If you leave out the tag, Docker uses `latest`, which can change under you, so pin a specific tag for anything you deploy.',
            },
            { kind: 'h', text: 'Inspecting and managing containers' },
            {
              kind: 'code',
              lang: 'bash',
              code: `docker ps                  # running containers
docker ps -a               # include stopped ones
docker logs -f web         # follow a container's output
docker exec -it web sh     # open a shell inside a running container
docker inspect web         # full JSON details (IP, mounts, env)
docker stats               # live CPU and memory per container
docker stop web            # SIGTERM, then SIGKILL after a timeout
docker rm web              # delete a stopped container`,
            },
            {
              kind: 'p',
              text: 'Notice how familiar this is from the Linux lessons: `docker stop` sends `SIGTERM` first, `docker logs` is like `journalctl`, and `docker exec` is like opening a shell on another machine.',
            },
            { kind: 'h', text: 'Containers are disposable' },
            {
              kind: 'p',
              text: 'Anything a container writes to its own writable layer disappears when you delete the container. This is a feature: you should be able to delete and recreate a container at any time. Data that must survive, such as a database, belongs in a **volume**, which you will meet in the Compose lesson.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `docker images              # images stored locally
docker rmi nginx:stable    # delete an image
docker system df           # disk used by images, containers, volumes
docker system prune        # remove stopped containers and dangling images`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: "Membership of the `docker` group is effectively root access on the host, because a user can start a container that mounts the host's filesystem. Only add trusted users to it.",
            },
          ],
          takeaways: [
            'An image is a read-only template; a container is a running instance of it.',
            'Containers share the host kernel, so they are light and fast to start.',
            'Port mapping is host:container, for example -p 8080:80.',
            'Pin image tags instead of relying on latest.',
            'Treat containers as disposable and keep lasting data in volumes.',
          ],
          exercise: {
            title: 'Explore a running container',
            steps: [
              'Run `nginx:stable` in the background on host port 8080 with the name `web`.',
              'Open a shell with `docker exec -it web sh` and find the default page under `/usr/share/nginx/html`.',
              'Change that page with `echo`, then reload the browser to see it.',
              'Delete the container with `docker rm -f web`, start a new one, and confirm your change is gone.',
              'Check `docker system df` and clean up with `docker system prune`.',
            ],
          },
          quiz: [
            {
              question: 'In `docker run -p 3000:80 myapp`, which port does your browser use on the host?',
              options: ['80', '3000', 'Both 80 and 3000', 'A random port'],
              answer: 1,
              explain: 'The format is host:container, so host port 3000 forwards to port 80 inside the container.',
            },
            {
              question: 'Why does a container start much faster than a virtual machine?',
              options: [
                'It uses a smaller kernel',
                'It is a host process isolated by the kernel, so there is no OS to boot',
                'Docker caches the whole VM in memory',
              ],
              answer: 1,
              explain: 'Containers share the host kernel and use namespaces and cgroups, so nothing needs to boot.',
            },
          ],
        },
        {
          title: 'Dockerfiles',
          minutes: 30,
          summary:
            'Write a Dockerfile that builds a small, fast and safe image for your own app, using layer caching, multi-stage builds and a non-root user.',
          body: [
            {
              kind: 'p',
              text: 'A **Dockerfile** is a recipe for an image. Each instruction adds a layer or a setting. Writing a good one is a real skill: the same app can produce an image of 1 GB that rebuilds in minutes, or one of 150 MB that rebuilds in seconds. In this lesson you will build a small Node.js web app, but the ideas apply to any language.',
            },
            { kind: 'h', text: 'The core instructions' },
            {
              kind: 'table',
              head: ['Instruction', 'Purpose'],
              rows: [
                ['`FROM`', 'The base image to start from'],
                ['`WORKDIR`', 'Sets (and creates) the working directory'],
                ['`COPY`', 'Copies files from the build context into the image'],
                ['`RUN`', 'Runs a command at build time and saves the result as a layer'],
                ['`ENV`', 'Sets an environment variable'],
                ['`EXPOSE`', 'Documents the port the app listens on'],
                ['`USER`', 'Which user later instructions and the container run as'],
                ['`CMD`', 'The default command when the container starts'],
              ],
            },
            {
              kind: 'p',
              text: 'Here is a first, simple version for an app with a `package.json`, a lock file and a `server.js`:',
            },
            {
              kind: 'code',
              lang: 'dockerfile',
              code: `FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
ENV NODE_ENV=production
EXPOSE 3000
USER node
CMD ["node", "server.js"]`,
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `docker build -t hello:1.0 .
docker run --rm -p 3000:3000 hello:1.0`,
            },
            { kind: 'h', text: 'Layer caching: order matters' },
            {
              kind: 'p',
              text: 'Docker caches each layer. When you rebuild, it reuses layers until it reaches the first instruction whose inputs changed, and rebuilds everything after it. That is why the example copies only the dependency files first and runs `npm ci` before copying the rest of the code. Editing `server.js` then reuses the cached dependency layer, and the rebuild takes seconds.',
            },
            {
              kind: 'p',
              text: 'Also add a `.dockerignore` file. It keeps junk and secrets out of the build context, which makes builds faster and images safer:',
            },
            {
              kind: 'code',
              lang: 'text',
              caption: '.dockerignore',
              code: `node_modules
.git
.env
*.log
dist`,
            },
            { kind: 'h', text: 'Multi-stage builds' },
            {
              kind: 'p',
              text: 'Many apps need compilers or dev tools to build but not to run. A **multi-stage build** uses one stage to build and copies only the result into a small final image. Here the app has a build step (for example TypeScript) that writes to `dist/`:',
            },
            {
              kind: 'code',
              lang: 'dockerfile',
              code: `# --- build stage ---
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# --- runtime stage ---
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "dist/server.js"]`,
            },
            {
              kind: 'p',
              text: 'The compilers and dev dependencies stay in the build stage and never reach production. For compiled languages like Go, the final stage can be tiny, because it only needs the single binary.',
            },
            { kind: 'h', text: 'Best practices checklist' },
            {
              kind: 'list',
              items: [
                'Pin the base image to a specific version (`node:22-slim`, not `node:latest`), and prefer slim or minimal variants.',
                'Run as a non-root user with `USER`. Official images often include one (the Node image has `node`).',
                'Use the exec form of `CMD` (`["node", "server.js"]`) so your app receives `SIGTERM` directly and can shut down cleanly.',
                'Combine related `RUN` steps and clean caches in the same step, for example `apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*`.',
                'Never put secrets in the Dockerfile or copy `.env` into the image. Pass configuration at run time with environment variables.',
                'Rebuild regularly so you pick up security fixes in the base image.',
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Deleting a file in a later layer does not remove it from the image: it still exists in the earlier layer and anyone with the image can extract it. Keep secrets out of every layer from the start.',
            },
          ],
          takeaways: [
            'A Dockerfile is a recipe; each instruction adds a layer or a setting.',
            'Copy dependency files and install them before copying the rest of the code to use the cache.',
            'Multi-stage builds keep build tools out of the final image.',
            'Run as a non-root user and use the exec form of CMD.',
            'Use .dockerignore and never bake secrets into an image.',
          ],
          exercise: {
            title: 'Containerize your web app',
            steps: [
              'Pick a small web app (yours, or a minimal Express or Flask app) that reads its port from an environment variable.',
              'Write a Dockerfile with a pinned slim base image, a non-root user and an exec-form CMD.',
              'Add a `.dockerignore` that excludes `.git`, `.env` and dependency folders.',
              'Build it, change one line of app code, rebuild, and note which steps used the cache.',
              'Check the image size with `docker images` and try to make it smaller with a multi-stage build.',
            ],
          },
          quiz: [
            {
              question: 'Why copy package.json and run npm ci before copying the rest of the source?',
              options: [
                'npm ci fails if source files exist',
                'So code changes do not invalidate the cached dependency layer',
                'It makes the container run as non-root',
                'Docker requires that order',
              ],
              answer: 1,
              explain: 'Layers rebuild from the first changed input onward; dependencies change less often than code.',
            },
            {
              question: 'You ran `RUN rm .env` after `COPY . .`. Is the secret gone from the image?',
              options: [
                'Yes, rm deletes it permanently',
                'Only if you use a multi-stage build',
                'No, it still exists in the earlier layer',
              ],
              answer: 2,
              explain: 'Each layer is kept in the image; a later deletion only hides the file in the final view.',
            },
          ],
        },
        {
          title: 'Compose and volumes',
          minutes: 30,
          summary:
            'Describe a whole app with its database in one compose.yaml file, keep data safe in volumes, and start everything with one command.',
          body: [
            {
              kind: 'p',
              text: 'Real apps are rarely one container. A web app usually needs a database, maybe a cache, and sometimes a worker. Typing long `docker run` commands for each one is error-prone. **Docker Compose** lets you describe all of them in one YAML file and manage them together with `docker compose` (the modern v2 command, written with a space).',
            },
            { kind: 'h', text: 'A compose file for an app and its database' },
            {
              kind: 'code',
              lang: 'yaml',
              caption: 'compose.yaml',
              code: `services:
  web:
    build: .
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: postgres://app:\${DB_PASSWORD}@db:5432/app
    depends_on:
      db:
        condition: service_healthy
    restart: unless-stopped

  db:
    image: postgres:17
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: \${DB_PASSWORD}
      POSTGRES_DB: app
    volumes:
      - db-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app"]
      interval: 5s
      retries: 10
    restart: unless-stopped

volumes:
  db-data:`,
            },
            {
              kind: 'p',
              text: 'A few things to notice. You no longer need a `version:` key at the top. `build: .` builds the image from the Dockerfile in this folder. `depends_on` with `service_healthy` waits until the database health check passes before starting the web app. And the database is not published with `ports`, so only other services on the same network can reach it.',
            },
            {
              kind: 'p',
              text: 'Variables such as `DB_PASSWORD` in the file come from your shell or from a `.env` file next to `compose.yaml`. Keep `.env` out of Git:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `echo "DB_PASSWORD=change-me-to-something-long" > .env
echo ".env" >> .gitignore`,
            },
            { kind: 'h', text: 'Networking by service name' },
            {
              kind: 'p',
              text: 'Compose creates a private network for the project. Each service is reachable from the others by its **service name**, so the web app connects to the host `db` on port 5432. You do not need to know any IP addresses.',
            },
            { kind: 'h', text: 'Volumes and bind mounts' },
            {
              kind: 'table',
              head: ['Type', 'Example', 'Use it for'],
              rows: [
                [
                  'Named volume',
                  '`db-data:/var/lib/postgresql/data`',
                  'Database files and other data Docker should manage',
                ],
                ['Bind mount', '`./src:/app/src`', 'Your source code during development, config files'],
              ],
            },
            {
              kind: 'p',
              text: "A **named volume** lives in Docker's storage area and survives when containers are deleted and recreated. A **bind mount** maps a folder from the host into the container, which is handy for live code reloading in development.",
            },
            { kind: 'h', text: 'Everyday commands' },
            {
              kind: 'code',
              lang: 'bash',
              code: `docker compose up -d          # build if needed and start everything
docker compose ps             # status of each service
docker compose logs -f web    # follow one service's logs
docker compose exec db psql -U app   # a SQL shell in the db container
docker compose up -d --build  # rebuild after code changes
docker compose down           # stop and remove containers (volumes stay)
docker compose down -v        # also delete volumes: your data is gone!`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: '`docker compose down -v` deletes named volumes, including your database. Use it only when you really want a clean slate.',
            },
            {
              kind: 'p',
              text: 'Try it: after `up -d`, create a table with `docker compose exec db psql -U app`, then run `docker compose down` and `up -d` again. The table is still there because it lives in the `db-data` volume.',
            },
            {
              kind: 'code',
              lang: 'sql',
              code: `CREATE TABLE notes (id serial PRIMARY KEY, body text NOT NULL);
INSERT INTO notes (body) VALUES ('hello from a volume');
SELECT * FROM notes;`,
            },
            { kind: 'h', text: 'Development and production settings' },
            {
              kind: 'p',
              text: 'You often want slightly different settings on your laptop and on a server. In development you might mount your source code and publish the database port so a GUI tool can reach it; in production you want neither. `docker compose` automatically merges a file named `compose.override.yaml` on top of `compose.yaml` if it exists, so a common pattern is to keep production-safe settings in `compose.yaml` and development extras in the override file, which you do not copy to the server.',
            },
            {
              kind: 'code',
              lang: 'yaml',
              caption: 'compose.override.yaml (development only)',
              code: `services:
  web:
    volumes:
      - ./src:/app/src
  db:
    ports:
      - "127.0.0.1:5432:5432"`,
            },
            {
              kind: 'p',
              text: 'Run `docker compose config` to print the final merged configuration. It is the quickest way to check what Compose will actually do, and it also catches indentation mistakes in your YAML.',
            },
            {
              kind: 'p',
              text: 'For more patterns, the [Docker get started guide](https://docs.docker.com/get-started/) has a full multi-container walkthrough.',
            },
          ],
          takeaways: [
            'compose.yaml describes all services, networks and volumes of an app.',
            'Services reach each other by service name on a private network.',
            'Named volumes keep data when containers are recreated.',
            'Put secrets in a .env file that is not committed to Git.',
            'docker compose down -v deletes your data; use it with care.',
          ],
          exercise: {
            title: 'Module project: containerize a web app and its database',
            steps: [
              'Write a `compose.yaml` with a `web` service built from your Dockerfile and a `db` service using a pinned Postgres image.',
              'Store the database password in `.env` and add `.env` to `.gitignore`.',
              'Add a health check to `db` and make `web` wait for it with `depends_on`.',
              'Make your app read and write one table, then prove data survives `docker compose down` and `up -d`.',
              'Write a README that explains how to start the project with one command.',
            ],
          },
          quiz: [
            {
              question: 'Inside the Compose network, how does the web service reach the database?',
              options: [
                'localhost:5432',
                'The host name db, the service name',
                "The host machine's public IP",
                'It cannot without publishing ports',
              ],
              answer: 1,
              explain: 'Compose gives each service a DNS name equal to its service name on the project network.',
            },
            {
              question: 'Which command removes the containers but keeps the database data?',
              options: ['docker compose down -v', 'docker system prune -a --volumes', 'docker compose down'],
              answer: 2,
              explain: 'Plain down removes containers and networks; named volumes are only removed with -v.',
            },
          ],
        },
      ],
    },
    {
      lessons: [
        {
          title: 'SSH and keys',
          minutes: 25,
          summary:
            'Rent a small cloud server, log in with SSH, and replace passwords with key pairs so only your computer can get in.',
          body: [
            {
              kind: 'p',
              text: 'Now it is time for a server of your own. Any provider that sells small Linux virtual servers works; the smallest plan, with 1 vCPU and 1 to 2 GB of memory, is plenty for this course. Choose the latest Ubuntu LTS image. You will manage it entirely over **SSH** (Secure Shell), an encrypted connection to a shell on the server.',
            },
            { kind: 'h', text: 'How SSH key authentication works' },
            {
              kind: 'p',
              text: 'Passwords can be guessed, and bots try common passwords against every public server all day long. SSH keys are much stronger. You create a **key pair** on your computer: a **private key** that never leaves it, and a **public key** you copy to the server. When you connect, the server sends a challenge that only the holder of the private key can sign. The private key itself is never sent.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `# on your own computer
ssh-keygen -t ed25519 -C "laptop-2026"
# accept the default path (~/.ssh/id_ed25519) and set a passphrase
ls ~/.ssh
# id_ed25519      <- private key: keep secret
# id_ed25519.pub  <- public key: safe to share`,
            },
            {
              kind: 'p',
              text: 'Ed25519 keys are short, fast and secure, and they are the usual choice today. The passphrase encrypts the private key on disk, so a stolen laptop does not mean a stolen server. An agent (`ssh-agent`, or your OS keychain) remembers it so you do not type it every time.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Most providers let you paste your public key when you create the server. Do that, and the server will accept your key from the first login.',
            },
            { kind: 'h', text: 'First login and a normal user' },
            {
              kind: 'p',
              text: "Your provider shows the server's public IP address. Log in as the initial user (often `root` or `ubuntu`), then create your own user with sudo rights, exactly as in the Linux module, and copy your key to it.",
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `ssh root@203.0.113.10            # first login (use your server's IP)
adduser deploy
usermod -aG sudo deploy
# copy root's authorized keys to the new user
rsync --archive --chown=deploy:deploy ~/.ssh /home/deploy`,
            },
            {
              kind: 'p',
              text: 'If the server only had a password at first, use `ssh-copy-id deploy@203.0.113.10` from your computer instead; it appends your public key to `~/.ssh/authorized_keys` on the server with the right permissions (the `.ssh` folder must be `700` and the file `600`).',
            },
            {
              kind: 'p',
              text: 'Now open a **new** terminal and check that `ssh deploy@203.0.113.10` works and that `sudo whoami` prints `root`. Keep the old session open until you are sure.',
            },
            { kind: 'h', text: 'Hardening the SSH server' },
            {
              kind: 'p',
              text: 'Once key login works for your sudo user, turn off password logins and direct root logins. On current Ubuntu, put your settings in a drop-in file:',
            },
            {
              kind: 'code',
              lang: 'text',
              caption: '/etc/ssh/sshd_config.d/10-hardening.conf',
              code: `PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no`,
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `sudo sshd -t                 # test the config; no output means OK
sudo systemctl reload ssh    # the service is named ssh on Ubuntu/Debian`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: "Never close your working session until you have opened a second one with the new settings. If you make a mistake, the open session is your only way back in; otherwise you will need the provider's web console.",
            },
            { kind: 'h', text: 'A handy client config' },
            {
              kind: 'p',
              text: 'Typing the IP and user each time gets old. Add an entry to `~/.ssh/config` on your computer:',
            },
            {
              kind: 'code',
              lang: 'text',
              caption: '~/.ssh/config',
              code: `Host myserver
    HostName 203.0.113.10
    User deploy
    IdentityFile ~/.ssh/id_ed25519`,
            },
            {
              kind: 'p',
              text: "Now `ssh myserver` logs you in, and `scp file.txt myserver:/tmp/` or `rsync -av ./site/ myserver:/srv/site/` copy files. On the first connection SSH shows the server's host key fingerprint and stores it in `~/.ssh/known_hosts`; if that fingerprint ever changes unexpectedly, SSH warns you, because it could mean someone is intercepting the connection.",
            },
            {
              kind: 'p',
              text: 'The [DigitalOcean community tutorials](https://www.digitalocean.com/community/tutorials) have step-by-step initial server setup guides for each Ubuntu release if you want a second explanation.',
            },
          ],
          takeaways: [
            'The private key stays on your computer; only the public key goes to the server.',
            'Use Ed25519 keys protected with a passphrase.',
            'Log in as a normal sudo user, not root.',
            'Disable password and root logins only after key login works, and keep a session open while testing.',
            'An ~/.ssh/config entry makes daily SSH use short and consistent.',
          ],
          exercise: {
            title: 'Set up key-only access to your server',
            steps: [
              'Create an Ed25519 key pair with a passphrase on your computer.',
              'Create a small Ubuntu LTS server at a provider of your choice and add your public key.',
              'Create a `deploy` user with sudo rights and copy your key to it.',
              'Disable password and root logins in a drop-in file, test with `sshd -t`, and reload SSH.',
              'From a second terminal, confirm `ssh deploy@...` works and `ssh root@...` is refused.',
              'Add a `Host` entry to `~/.ssh/config` so `ssh myserver` works.',
            ],
          },
          quiz: [
            {
              question: 'Which file must you never copy to a server or share?',
              options: ['~/.ssh/id_ed25519.pub', '~/.ssh/known_hosts', '~/.ssh/id_ed25519', '~/.ssh/config'],
              answer: 2,
              explain: 'The file without .pub is the private key; whoever has it can log in as you.',
            },
            {
              question: 'Why keep your current SSH session open while you change sshd settings?',
              options: [
                'The new settings only apply to open sessions',
                'If the change locks you out, the open session lets you fix it',
                'SSH refuses to reload with no sessions open',
              ],
              answer: 1,
              explain: 'Existing sessions survive a reload, so they are your safety line if new logins fail.',
            },
          ],
        },
        {
          title: 'Firewalls and updates',
          minutes: 20,
          summary:
            'Close every port you do not need with ufw, and keep the server patched automatically with unattended-upgrades.',
          body: [
            {
              kind: 'p',
              text: 'A server on the public internet is probed constantly by automated scanners. Two simple habits remove most of the risk: only expose the ports you actually use, and install security updates quickly. Ubuntu makes both easy with `ufw` and `unattended-upgrades`.',
            },
            { kind: 'h', text: 'What is listening?' },
            {
              kind: 'p',
              text: 'Before you write firewall rules, see which programs are listening for connections and on which addresses:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `sudo ss -tulpn
# t=TCP u=UDP l=listening p=process n=numeric
# 0.0.0.0:22  or  [::]:22   -> reachable from everywhere
# 127.0.0.1:5432            -> only from this machine`,
            },
            {
              kind: 'p',
              text: 'A service bound to `127.0.0.1` is already private. A service bound to `0.0.0.0` accepts connections on every network interface, which is what the firewall is there to control.',
            },
            { kind: 'h', text: 'A simple firewall with ufw' },
            {
              kind: 'p',
              text: "**ufw** (Uncomplicated Firewall) is a friendly front end for the kernel's packet filter. A good default for a web server is: deny all incoming traffic, allow all outgoing traffic, then open SSH, HTTP and HTTPS.",
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH        # allow SSH BEFORE enabling!
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status verbose`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: "Always allow SSH before running `ufw enable`, or you will cut off your own connection and need the provider's web console to recover.",
            },
            {
              kind: 'p',
              text: 'You can make rules tighter, for example `sudo ufw allow from 198.51.100.7 to any port 22 proto tcp` lets only one address use SSH. `sudo ufw status numbered` and `sudo ufw delete 3` list and remove rules. Many cloud providers also offer a network firewall in their control panel; using both is fine.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Docker publishes container ports by writing its own packet filter rules, which are evaluated before ufw\'s. A Compose service with `ports: ["5432:5432"]` can be reachable from the internet even if ufw says deny. Do not publish ports you do not need, or bind them to localhost: `"127.0.0.1:5432:5432"`.',
            },
            { kind: 'h', text: 'Automatic security updates' },
            {
              kind: 'p',
              text: 'Most break-ins on small servers use known bugs that already have fixes. **unattended-upgrades** installs security updates every day without you logging in. It is often installed on Ubuntu cloud images already; make sure it is on:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `sudo apt update
sudo apt install unattended-upgrades
sudo dpkg-reconfigure --priority=low unattended-upgrades   # answer Yes
cat /etc/apt/apt.conf.d/20auto-upgrades
# APT::Periodic::Update-Package-Lists "1";
# APT::Periodic::Unattended-Upgrade "1";`,
            },
            {
              kind: 'p',
              text: 'The main settings live in `/etc/apt/apt.conf.d/50unattended-upgrades`. By default only the security pocket is upgraded, which is a safe choice. Some updates, like a new kernel, need a reboot. You can let the server reboot itself at a quiet time:',
            },
            {
              kind: 'code',
              lang: 'text',
              caption: 'in /etc/apt/apt.conf.d/50unattended-upgrades',
              code: `Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:00";`,
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `sudo unattended-upgrade --dry-run --debug   # test without changing anything
ls /var/run/reboot-required 2>/dev/null && echo "reboot needed"
less /var/log/unattended-upgrades/unattended-upgrades.log`,
            },
            { kind: 'h', text: 'Check from the outside' },
            {
              kind: 'p',
              text: 'Rules on paper are not the same as rules that work. From your own computer, not from the server, test which ports actually answer. Only scan servers you own. `nc` (netcat) checks a single port, and `nmap`, if you install it, checks many at once:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `# run these on your laptop, against your own server's IP
nc -zv 203.0.113.10 22      # should succeed
nc -zv 203.0.113.10 5432    # should time out or be refused
nmap -Pn 203.0.113.10       # lists open ports on common port numbers`,
            },
            {
              kind: 'p',
              text: 'If a port you expected to be closed shows as open, go back to `ss -tulpn` on the server to find which program owns it, and check whether Docker published it. Repeat this check after every change to your Compose files.',
            },
            { kind: 'h', text: 'A few more habits' },
            {
              kind: 'list',
              items: [
                'Install only what you need; every package and open port is something to patch.',
                'Watch `/var/log/auth.log` now and then. With password login disabled, failed attempts are just noise, but it is good to know what normal looks like.',
                'Tools such as `fail2ban` can block addresses that fail to log in repeatedly. They are a nice extra, not a replacement for key-only SSH.',
                'Remember that your containers need updating too: rebuild images and pull new base images regularly.',
              ],
            },
          ],
          takeaways: [
            'ss -tulpn shows what is listening and on which address.',
            'Default to deny incoming, then allow only SSH, HTTP and HTTPS.',
            'Allow SSH before enabling ufw.',
            'Published Docker ports can bypass ufw; publish only what you need.',
            'unattended-upgrades installs security fixes automatically.',
          ],
          exercise: {
            title: 'Lock down your server',
            steps: [
              'Run `sudo ss -tulpn` and write down every listening port and the program behind it.',
              'Configure ufw to deny incoming by default and allow OpenSSH, 80 and 443, then enable it.',
              'From your own computer, confirm SSH still works.',
              'Install and enable unattended-upgrades and run a dry run.',
              'Check whether a reboot is required and, if so, reboot and confirm your services come back.',
            ],
          },
          quiz: [
            {
              question: 'What is the safe order when turning on ufw over SSH?',
              options: [
                'ufw enable, then ufw allow OpenSSH',
                'ufw allow OpenSSH, then ufw enable',
                'The order does not matter',
                'Disable SSH first',
              ],
              answer: 1,
              explain: 'Enabling first with a deny-incoming default would block your SSH session.',
            },
            {
              question: 'A database container is published as "5432:5432" and ufw denies 5432. What is true?',
              options: [
                'It is safe because ufw blocks it',
                "Docker's own rules may still make it reachable from outside",
                'Docker refuses to start the container',
              ],
              answer: 1,
              explain:
                'Docker inserts packet filter rules that are evaluated before ufw, so publish only needed ports or bind to 127.0.0.1.',
            },
          ],
        },
        {
          title: 'Reverse proxy and HTTPS',
          minutes: 30,
          summary:
            "Put a reverse proxy in front of your app, point a domain at your server, and get a free HTTPS certificate from Let's Encrypt that renews itself.",
          body: [
            {
              kind: 'p',
              text: 'Your app listens on a port like 3000 and speaks plain HTTP. Visitors expect `https://yourdomain` on port 443 with a valid certificate. The usual way to bridge the two is a **reverse proxy**: a web server that accepts public requests, handles HTTPS, and forwards each request to your app on the private side.',
            },
            { kind: 'h', text: 'Why a reverse proxy?' },
            {
              kind: 'list',
              items: [
                'It terminates **TLS**, so your app does not have to deal with certificates.',
                'One server can host several apps and route by domain name or path.',
                'It can serve static files, compress responses and add security headers efficiently.',
                'Your app can stay bound to `127.0.0.1`, unreachable from the internet except through the proxy.',
              ],
            },
            { kind: 'h', text: "Domains and Let's Encrypt" },
            {
              kind: 'p',
              text: "First, buy or use a domain and create a DNS **A record** (and an **AAAA** record for IPv6 if your server has one) that points a name such as `app.example.com` to your server's IP. Check it with `dig +short app.example.com`.",
            },
            {
              kind: 'p',
              text: "**Let's Encrypt** is a free certificate authority. It uses the ACME protocol: your server proves it controls the domain, usually by answering a challenge over HTTP on port 80, and receives a certificate valid for 90 days. Software on the server renews it automatically well before it expires. That is why port 80 must be open even if you only want HTTPS.",
            },
            { kind: 'h', text: 'Option A: Caddy (automatic HTTPS)' },
            {
              kind: 'p',
              text: 'Caddy gets and renews certificates by itself. Install it from its official apt repository (see its docs), then the whole config for one app is three lines:',
            },
            {
              kind: 'code',
              lang: 'text',
              caption: '/etc/caddy/Caddyfile',
              code: `app.example.com {
	reverse_proxy 127.0.0.1:3000
}`,
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `sudo systemctl reload caddy
journalctl -u caddy -f      # watch it obtain the certificate`,
            },
            {
              kind: 'p',
              text: 'Caddy also redirects HTTP to HTTPS for you. If you prefer to run it in Docker, put it in your `compose.yaml` with ports 80 and 443 published and a volume for `/data` so certificates survive restarts.',
            },
            { kind: 'h', text: 'Option B: nginx with Certbot' },
            {
              kind: 'p',
              text: 'nginx is extremely common, so it is worth knowing too. Create a server block that proxies to your app:',
            },
            {
              kind: 'code',
              lang: 'nginx',
              caption: '/etc/nginx/sites-available/app',
              code: `server {
    listen 80;
    server_name app.example.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}`,
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `sudo ln -s /etc/nginx/sites-available/app /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d app.example.com      # gets the cert and edits the config
sudo certbot renew --dry-run                 # test automatic renewal`,
            },
            {
              kind: 'p',
              text: 'Certbot adds `listen 443 ssl` and the certificate paths to your server block and sets up a timer that renews certificates automatically. The `X-Forwarded-*` headers tell your app the original client address and that the request arrived over HTTPS.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Make your app listen on `127.0.0.1` only, or in Docker publish it as `"127.0.0.1:3000:3000"`. Then the only public way in is through the proxy and HTTPS.',
            },
            { kind: 'h', text: 'Checking and hardening the result' },
            {
              kind: 'p',
              text: 'You can inspect the certificate your server presents, including who issued it and when it expires, with `openssl`:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `openssl s_client -connect app.example.com:443 -servername app.example.com </dev/null 2>/dev/null \\
  | openssl x509 -noout -issuer -dates`,
            },
            {
              kind: 'p',
              text: 'Once HTTPS works reliably, consider adding the `Strict-Transport-Security` header, which tells browsers to always use HTTPS for your domain. Start with a short `max-age` while you test, because browsers remember it. In Caddy you add it with a `header` directive, and in nginx with `add_header` inside the HTTPS server block. Also make sure your app trusts the `X-Forwarded-Proto` header only from the proxy, so it builds correct `https://` links and sets cookies with the `Secure` attribute.',
            },
            {
              kind: 'p',
              text: "Test your result with `curl -I https://app.example.com` and in a browser. The [DigitalOcean community tutorials](https://www.digitalocean.com/community/tutorials) have detailed guides for both Caddy and nginx with Let's Encrypt.",
            },
          ],
          takeaways: [
            'A reverse proxy handles HTTPS and forwards requests to your app on a private port.',
            'A DNS A record must point your domain at the server before you request a certificate.',
            "Let's Encrypt certificates are free, last 90 days and renew automatically.",
            'Caddy does HTTPS automatically; nginx uses Certbot.',
            'Keep the app bound to localhost so only the proxy is public.',
          ],
          exercise: {
            title: 'Module project: your app on a public address with HTTPS',
            steps: [
              'Point a domain or subdomain at your server with an A record and check it with `dig`.',
              'Run your containerized app from the previous module on the server, published only on `127.0.0.1:3000`.',
              'Install Caddy or nginx and configure it to proxy your domain to the app.',
              "Obtain a Let's Encrypt certificate and confirm `https://` works with a valid padlock.",
              'Confirm `http://` redirects to `https://` and that port 3000 is not reachable from outside.',
            ],
          },
          quiz: [
            {
              question: "Why must port 80 be open for the usual Let's Encrypt setup?",
              options: [
                'HTTPS runs on port 80',
                'The HTTP challenge that proves domain control is answered on port 80',
                "Let's Encrypt only supports HTTP sites",
                'Browsers need it to download certificates',
              ],
              answer: 1,
              explain: 'The HTTP-01 challenge is served over plain HTTP on port 80 during issuance and renewal.',
            },
            {
              question: 'What does a reverse proxy do in this setup?',
              options: [
                "It hides your server's IP address from DNS",
                'It replaces the firewall',
                'It accepts public HTTPS requests and forwards them to your app',
              ],
              answer: 2,
              explain: 'The proxy terminates TLS and passes each request to the app on its private port.',
            },
          ],
        },
      ],
    },
    {
      lessons: [
        {
          title: 'Continuous integration',
          minutes: 25,
          summary:
            'Run your tests and build your image automatically on every push and pull request with a GitHub Actions workflow.',
          body: [
            {
              kind: 'p',
              text: '**Continuous integration** (CI) means every change is automatically built and tested as soon as it is pushed. Instead of finding out on deploy day that something is broken, you find out within minutes, while the change is fresh in your mind. In this lesson you will write a GitHub Actions workflow, but the same ideas apply to any CI service.',
            },
            { kind: 'h', text: 'Workflows, jobs and steps' },
            {
              kind: 'p',
              text: 'A **workflow** is a YAML file in `.github/workflows/` of your repository. It has triggers (`on:`), one or more **jobs** that run on fresh virtual machines called runners, and each job has **steps**: either shell commands (`run:`) or reusable **actions** (`uses:`).',
            },
            {
              kind: 'code',
              lang: 'yaml',
              caption: '.github/workflows/ci.yml',
              code: `name: CI

on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm

      - run: npm ci
      - run: npm run lint
      - run: npm test

  docker:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Build image
        run: docker build -t hello:\${{ github.sha }} .`,
            },
            {
              kind: 'p',
              text: "Read it from the top. It runs on pushes to `main` and on every pull request. `permissions` gives the workflow's token only read access, which is a good default. The `test` job checks out the code, installs Node with dependency caching, and runs lint and tests. The `docker` job only starts if `test` passed (`needs: test`) and builds the image, tagged with the commit SHA.",
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Expressions like `github.sha` inside double curly braces are filled in by GitHub at run time. You can use them in most fields, but avoid putting untrusted values such as pull request titles directly into `run:` commands, because that can lead to command injection.',
            },
            { kind: 'h', text: 'Tests that need a database' },
            {
              kind: 'p',
              text: 'Integration tests often need a real database. A job can start **service containers** next to the runner:',
            },
            {
              kind: 'code',
              lang: 'yaml',
              code: `  integration:
    runs-on: ubuntu-latest
    services:
      db:
        image: postgres:17
        env:
          POSTGRES_PASSWORD: test
        ports:
          - 5432:5432
        options: >-
          --health-cmd "pg_isready -U postgres"
          --health-interval 5s
          --health-retries 10
    env:
      DATABASE_URL: postgres://postgres:test@localhost:5432/postgres
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run test:integration`,
            },
            {
              kind: 'p',
              text: 'The password here is a throwaway value for a temporary test database, so it is fine in the file. Real secrets are different, and you will handle them in the next lesson.',
            },
            { kind: 'h', text: 'Making CI useful' },
            {
              kind: 'list',
              items: [
                '**Fast**: cache dependencies and run independent jobs in parallel. A slow pipeline gets ignored.',
                '**Reliable**: a test that fails randomly ("flaky") teaches people to ignore red builds. Fix or remove it.',
                '**Required**: in the repository settings, protect `main` with a rule that requires the CI checks to pass before a pull request can merge.',
                '**Reproducible**: run the same commands locally (`npm ci`, `npm test`) that CI runs, so a failure is easy to reproduce.',
                '**Pinned**: use major versions of actions (`@v4`) at least; security-conscious teams pin to a full commit SHA.',
              ],
            },
            {
              kind: 'p',
              text: 'After you push the workflow, open the **Actions** tab of your repository to watch it run. Click a failed step to see its log, just as you would read `journalctl` on a server.',
            },
            {
              kind: 'table',
              head: ['Term', 'Meaning'],
              rows: [
                ['Runner', 'The fresh VM that executes a job'],
                ['Job', 'A group of steps on one runner; jobs run in parallel unless `needs` links them'],
                ['Step', 'One command or action'],
                ['Action', 'A reusable step published in a repository, used with `uses:`'],
                ['Artifact', 'A file a job saves for later jobs or for download'],
              ],
            },
          ],
          takeaways: [
            'CI builds and tests every change automatically, giving fast feedback.',
            'A workflow has triggers, jobs and steps, and lives in .github/workflows/.',
            'Use needs to order jobs and service containers for test databases.',
            'Keep the default token permissions minimal.',
            'Require green CI before merging into main.',
          ],
          exercise: {
            title: 'Add CI to your project',
            steps: [
              'Add at least one real test to your app if it has none.',
              'Create `.github/workflows/ci.yml` that installs dependencies, lints and tests on push and pull request.',
              'Add a second job that builds the Docker image and runs only after tests pass.',
              'Open a pull request with a deliberately failing test and watch CI turn red; then fix it.',
              'Protect `main` so the CI check is required before merging.',
            ],
          },
          quiz: [
            {
              question: 'What does `needs: test` on a job do?',
              options: [
                'Runs the job in parallel with test',
                'Runs the job only after the test job succeeds',
                'Installs the test framework',
                'Skips the job on pull requests',
              ],
              answer: 1,
              explain: 'needs creates a dependency: the job waits for test and is skipped if it fails.',
            },
            {
              question: 'Why set `permissions: contents: read` in a workflow?',
              options: [
                'It makes the workflow faster',
                'It is required for checkout to work',
                "It limits what the workflow's token can do if a step is compromised",
              ],
              answer: 2,
              explain: 'Least privilege: the token gets only the access the workflow actually needs.',
            },
          ],
        },
        {
          title: 'Automatic deployment',
          minutes: 30,
          summary:
            'Extend your pipeline so every green build on main is pushed as an image and rolled out to your server over SSH, with secrets kept out of the code.',
          body: [
            {
              kind: 'p',
              text: '**Continuous deployment** (CD) takes CI one step further: when a change on `main` passes all checks, it goes live automatically. The process is the same every time, so deploys become boring, small and frequent, which is exactly what you want. In this lesson you will build a simple, understandable pipeline: build an image, push it to a registry, then tell the server to pull and restart.',
            },
            { kind: 'h', text: 'The plan' },
            {
              kind: 'list',
              ordered: true,
              items: [
                'CI tests the code (previous lesson).',
                'A job builds the image and pushes it to a container registry, tagged with the commit SHA.',
                'A job connects to your server over SSH and runs `docker compose pull` and `docker compose up -d`.',
                'The server checks the app is healthy.',
              ],
            },
            {
              kind: 'p',
              text: "GitHub's own registry, GitHub Container Registry (`ghcr.io`), works well because the workflow can log in with its built-in token.",
            },
            { kind: 'h', text: 'Secrets' },
            {
              kind: 'p',
              text: 'The deploy job needs an SSH private key to reach your server. Never commit it. Create a **separate** key pair just for deployments, add its public key to `~/.ssh/authorized_keys` of a `deploy` user on the server, and store the private key as a repository secret (Settings, then Secrets and variables, then Actions) named `DEPLOY_SSH_KEY`. Add `DEPLOY_HOST` too. Secrets are masked in logs and are not given to workflows triggered from forks.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `# on your computer: a dedicated key without a passphrase for CI
ssh-keygen -t ed25519 -f deploy_key -C "ci-deploy" -N ""
ssh-copy-id -i deploy_key.pub deploy@app.example.com
# paste the contents of deploy_key into the DEPLOY_SSH_KEY secret,
# then delete the local private key file
# also record the server's host key for the workflow:
ssh-keyscan app.example.com`,
            },
            { kind: 'h', text: 'The deploy workflow' },
            {
              kind: 'code',
              lang: 'yaml',
              caption: '.github/workflows/deploy.yml',
              code: `name: Deploy

on:
  push:
    branches: [main]

concurrency: production

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm test

  publish:
    needs: test
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write
    steps:
      - uses: actions/checkout@v4
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: \${{ github.actor }}
          password: \${{ secrets.GITHUB_TOKEN }}
      - uses: docker/build-push-action@v6
        with:
          push: true
          tags: ghcr.io/\${{ github.repository }}:\${{ github.sha }}

  deploy:
    needs: publish
    runs-on: ubuntu-latest
    environment: production
    steps:
      - name: Set up SSH
        run: |
          mkdir -p ~/.ssh
          echo "\${{ secrets.DEPLOY_SSH_KEY }}" > ~/.ssh/id_ed25519
          chmod 600 ~/.ssh/id_ed25519
          echo "\${{ secrets.DEPLOY_KNOWN_HOSTS }}" > ~/.ssh/known_hosts
      - name: Roll out
        run: |
          ssh deploy@\${{ secrets.DEPLOY_HOST }} \\
            "cd /srv/app && IMAGE_TAG=\${{ github.sha }} docker compose pull web && IMAGE_TAG=\${{ github.sha }} docker compose up -d web"`,
            },
            {
              kind: 'p',
              text: 'Note that GitHub Container Registry requires the repository part of the image name to be lowercase; if your user or repository name has capitals, set the tag to a lowercase name. `concurrency: production` makes sure two deploys never run at the same time. `environment: production` lets you add protection rules, such as a required reviewer, in the repository settings. On the server, `compose.yaml` references the tag through a variable:',
            },
            {
              kind: 'code',
              lang: 'yaml',
              caption: '/srv/app/compose.yaml (excerpt)',
              code: `services:
  web:
    image: ghcr.io/your-user/your-repo:\${IMAGE_TAG:-latest}
    ports:
      - "127.0.0.1:3000:3000"
    env_file: .env
    restart: unless-stopped`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'If the package is private, log the server in once with `docker login ghcr.io` using a personal access token that can only read packages.',
            },
            { kind: 'h', text: 'Rolling back' },
            {
              kind: 'p',
              text: 'Because every image is tagged with its commit SHA, rolling back is just deploying an older tag: `IMAGE_TAG=<old-sha> docker compose up -d web`. Database migrations are the tricky part. Make them backward compatible (for example, add a column in one release and remove the old one in a later release), so the previous version of the app still works with the new schema.',
            },
            {
              kind: 'p',
              text: 'Finally, add a health check after the rollout, such as `curl --fail https://app.example.com/health`, so the pipeline turns red if the new version does not answer.',
            },
          ],
          takeaways: [
            'Continuous deployment makes releases small, frequent and identical every time.',
            'Tag images with the commit SHA so any version can be redeployed.',
            'Keep keys in repository secrets, use a dedicated deploy key, and pin the host key.',
            'Use concurrency and environments to avoid overlapping or unreviewed deploys.',
            'Make database migrations backward compatible so rollbacks work.',
          ],
          exercise: {
            title: 'Deploy on every push to main',
            steps: [
              'Create a dedicated deploy key and add its public key to the `deploy` user on your server.',
              'Store `DEPLOY_SSH_KEY`, `DEPLOY_HOST` and `DEPLOY_KNOWN_HOSTS` as repository secrets.',
              "Change your server's `compose.yaml` to use an image from `ghcr.io` with an `IMAGE_TAG` variable.",
              'Write the deploy workflow, push a visible change to `main`, and watch it go live.',
              'Roll back to the previous SHA by hand and confirm the old version is served.',
            ],
          },
          quiz: [
            {
              question: 'Why tag images with the commit SHA instead of only latest?',
              options: [
                'Registries reject the latest tag',
                'Each deploy is traceable and any earlier version can be redeployed',
                'It makes images smaller',
              ],
              answer: 1,
              explain: 'A unique, immutable tag per commit tells you exactly what runs and makes rollback simple.',
            },
            {
              question: 'Where should the SSH private key used by the deploy job be stored?',
              options: [
                'In the repository under .github/',
                'In the Dockerfile',
                'In the workflow YAML in base64',
                'As an encrypted repository or environment secret',
              ],
              answer: 3,
              explain: 'Secrets are encrypted, masked in logs and never part of the code history.',
            },
          ],
        },
        {
          title: 'Backups and monitoring',
          minutes: 25,
          summary:
            'Back up your database automatically, prove you can restore it, and find out about problems before your users do.',
          body: [
            {
              kind: 'p',
              text: 'Your app is live and deploys itself. Two questions remain: if the server disappeared tonight, could you get your data back? And if the app went down, would you know? Backups and monitoring answer them. Neither is exciting, and both are what separate a hobby project from a service people can rely on.',
            },
            { kind: 'h', text: 'Backing up a database' },
            {
              kind: 'p',
              text: "Copying a running database's files is not a reliable backup. Use the database's own dump tool. For PostgreSQL in Compose:",
            },
            {
              kind: 'code',
              lang: 'bash',
              caption: '/srv/app/backup.sh',
              code: `#!/usr/bin/env bash
set -euo pipefail
cd /srv/app
STAMP=$(date +%Y-%m-%d_%H%M)
mkdir -p backups
docker compose exec -T db pg_dump -U app -Fc app > "backups/app_$STAMP.dump"
# keep the last 14 local copies
ls -1t backups/app_*.dump | tail -n +15 | xargs -r rm --`,
            },
            {
              kind: 'p',
              text: "`-Fc` writes PostgreSQL's compressed custom format, which `pg_restore` reads. `set -euo pipefail` makes the script stop on any error instead of quietly writing an empty file. Run it every night with a systemd timer:",
            },
            {
              kind: 'code',
              lang: 'text',
              caption: '/etc/systemd/system/app-backup.service and app-backup.timer',
              code: `# app-backup.service
[Unit]
Description=Back up the app database

[Service]
Type=oneshot
User=deploy
ExecStart=/srv/app/backup.sh

# app-backup.timer
[Unit]
Description=Nightly app backup

[Timer]
OnCalendar=*-*-* 02:30
Persistent=true

[Install]
WantedBy=timers.target`,
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `chmod +x /srv/app/backup.sh
sudo systemctl daemon-reload
sudo systemctl enable --now app-backup.timer
systemctl list-timers app-backup.timer
sudo systemctl start app-backup.service   # run once now to test`,
            },
            { kind: 'h', text: 'The 3-2-1 rule and restore tests' },
            {
              kind: 'p',
              text: "A backup on the same server dies with the server. A common rule of thumb is **3-2-1**: keep 3 copies of your data, on 2 different kinds of storage, with 1 copy off-site. For a small project, copying each dump to object storage at another provider (with a tool such as `rclone`, or your provider's backup feature) covers the off-site part. Encrypt backups that contain personal data.",
            },
            {
              kind: 'p',
              text: 'A backup you have never restored is only a hope. Practice a restore into a scratch database regularly:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `docker compose exec -T db createdb -U app restore_test
docker compose exec -T db pg_restore -U app -d restore_test < backups/app_2026-12-01_0230.dump
docker compose exec db psql -U app -d restore_test -c "SELECT count(*) FROM notes;"
docker compose exec -T db dropdb -U app restore_test`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Write the restore steps down while things are calm. During an outage you will not want to work them out from scratch.',
            },
            { kind: 'h', text: 'Monitoring: know before your users do' },
            {
              kind: 'p',
              text: 'Start simple. These four signals cover most problems on a small server:',
            },
            {
              kind: 'table',
              head: ['Signal', 'How to watch it'],
              rows: [
                ['Is the site up?', 'An external uptime checker that requests `/health` every minute and alerts you'],
                ['Is the disk filling?', '`df -h`; alert above about 80 percent'],
                ['Are services healthy?', '`systemctl --failed`, `docker compose ps`, container restart counts'],
                ['Are there new errors?', '`journalctl -p err`, `docker compose logs`, error tracking in the app'],
              ],
            },
            {
              kind: 'p',
              text: 'Give your app a `/health` endpoint that returns 200 only when it can reach the database. Point an external uptime service at it, because a monitor running on the same server cannot tell you that the server is down. Many providers offer free tiers for a few checks.',
            },
            {
              kind: 'p',
              text: "As you grow, you may add metrics (requests per second, latency, memory) with tools like Prometheus and Grafana, and central logs. Add them when you have a question they answer, not before. Also make sure Docker logs do not fill the disk: set the `json-file` driver's `max-size` and `max-file` options in `/etc/docker/daemon.json`.",
            },
          ],
          takeaways: [
            'Back up databases with their dump tools, on a schedule, with a systemd timer.',
            'Follow 3-2-1: several copies, different storage, one off-site.',
            'Test restores regularly and write the steps down.',
            'Monitor from outside the server with a /health endpoint and alerts.',
            'Watch disk space, failed services and new errors.',
          ],
          exercise: {
            title: 'Module project: a pipeline that tests and deploys, with backups',
            steps: [
              'Confirm your CI and deploy workflows run on every push to `main` and fail on broken tests.',
              'Add a `/health` endpoint and a post-deploy `curl --fail` check to the pipeline.',
              'Install the backup script and a nightly systemd timer, then run it once by hand.',
              'Copy one dump to storage outside the server and restore it into a scratch database.',
              'Set up an external uptime check with an alert to your email or phone.',
              'Write a one-page runbook: how to deploy, roll back, restore and where the logs are.',
            ],
          },
          quiz: [
            {
              question: 'Why is a backup stored only on the same server risky?',
              options: [
                'Dumps are too large to keep locally',
                'If the server or its disk is lost, the backup is lost too',
                'pg_restore cannot read local files',
              ],
              answer: 1,
              explain: 'Off-site copies protect against losing the machine; that is the 1 in 3-2-1.',
            },
            {
              question: 'Why monitor uptime from outside your server?',
              options: [
                'A monitor on the server cannot report that the server itself is down',
                'External monitors are always free',
                'It is required for HTTPS',
                'Internal monitors slow the app down',
              ],
              answer: 0,
              explain: 'If the machine or its network fails, an on-box monitor fails with it and sends nothing.',
            },
          ],
        },
      ],
    },
  ],
};

export default content;
