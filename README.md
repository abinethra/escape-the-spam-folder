# escape the spam folder

a small text adventure game that teaches you how to spot scams. you wake up trapped inside a spam folder and the only way out is to not get scammed. six rooms, six real scam tactics, three trust points. lose all three and you are stuck in the junk mail abyss forever.

play it here: https://abinethra.github.io/escape-the-spam-folder/

why i made this
most scam awareness stuff is a boring pdf or a poster nobody reads. i wanted something you can actually play in two minutes that shows you the red flags in a real looking message and then explains the trick. a lot of the scams in here (upi collect requests, otp calls, fake courier messages) are the ones that actually hit people in india, so i made sure those are in there.

how it works
·	you start with 3 trust
·	each room shows you a scam message and 3 choices
·	exactly one choice is safe, the other two cost you 1 trust
·	after you choose, you get a "red flags revealed" breakdown of the message so you can see what you missed
·	trust hits 0 and you get the scammed ending
·	finish all 6 rooms and you get an ending based on how much trust you have left, then a recap of every trick and a scam spotter rank (rookie, sharp-eyed, spam slayer)

the 6 scams
1.	fake prize (you've won, just pay a small fee)
2.	fake urgency (final notice invoice, pay in 2 hours)
3.	fake boss (gift card request)
4.	fake delivery and otp request (upi pin, collect requests)
5.	fake friend in trouble (needs money fast)
6.	fake tech support (the scary pop up with a phone number)

screenshots
<img width="1223" height="961" alt="Screenshot From 2026-11-27 20-54-10" src="https://github.com/user-attachments/assets/ed206660-e070-4667-b38c-ea9a5662bdcb" />
<img width="1223" height="961" alt="Screenshot From 2026-11-27 20-54-34" src="https://github.com/user-attachments/assets/e5d8b652-c5d4-4f3f-8452-647abd6a5d18" />
<img width="1223" height="961" alt="Screenshot From 2026-11-27 20-54-56" src="https://github.com/user-attachments/assets/a03d7a84-f2cc-49e5-96a4-d7bcade558b7" />
<img width="1223" height="961" alt="Screenshot From 2026-11-27 20-55-54" src="https://github.com/user-attachments/assets/96a1e1ef-939e-45f9-8df5-e6a87facb776" />
<img width="1223" height="961" alt="Screenshot From 2026-11-27 20-56-08" src="https://github.com/user-attachments/assets/3391e2a9-4c80-4f5a-8392-6db20d33fcde" />

built with: 
plain html, css and javascript. no frameworks, no backend, no build step.
·	index.html the game screens
·	style.css the pastel theme, all colours and fonts are css variables so it is easy to re-theme
·	game.js the game engine (trust, rooms, endings, recap, sound, keyboard support)
·	story.json all the rooms, scam messages, red flags, choices and endings

features: 
·	red flag reveal that highlights what was suspicious in each message
·	recap screen with a rank and a copy my result button
·	keyboard support, press 1, 2 or 3 to pick a choice
·	optional sound effects made with the web audio api, no audio files
·	works on mobile

run it locally: 
you need a local server because the game loads story.json with fetch, which browsers block if you just open the html file.
git clone https://github.com/abinethra/escape-the-spam-folder.git
cd escape-the-spam-folder
python -m http.server 8000

then open http://localhost:8000

how i built it: 
i planned the game, the six scam tactics, the story structure and the visual style (pulled from a carrd style pastel moodboard). then i wrote step by step prompts and used google ai studio to generate the code, tested it in the browser, and fixed what broke before committing each step.

want to add a scam?
the whole story lives in story.json. add a room with a scam message, a redFlags array and 3 choices (exactly one safe), and the game picks it up. just keep the room count in the ui in sync.

note: 
never type real passwords, otps or card details into any game or demo. this one never asks for them, and neither should anything else.
made by abi nethra:)
