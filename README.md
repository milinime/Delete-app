# Save The File

A local Node.js application for deploying encrypted, deadline-controlled files and challenges.

## Run locally

```bash
npm start
```

Open `http://localhost:3000/` through the server; do not open HTML files directly.

## Guess the Code

Hosts can set a **3–8 digit** secret code.

- 3–4 digits: 5 server clues
- 5–6 digits: 6 server clues
- 7–8 digits: 7 server clues

Each clue reports how many digits are exact and how many are misplaced. Wrong guesses do not consume a separate retry allowance; the task countdown is the limit.

## 2048

Hosts set the retry limit. Losing a board consumes one retry. Exhausting the retries expires and destroys the task file.

## Task rules

- Hosts cannot defuse their own tasks.
- Recipients can defuse successful Guess the Code or 2048 tasks.
- Successful defusal unlocks the file for the recipient.
- Aborted or expired tasks remove file availability.
- Uploaded task files are encrypted at rest and private static routes must not expose them.

## Validation

```bash
node --check server.js
npm test
```

`npm test` currently runs the project’s lightweight pure-function test suite.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).
