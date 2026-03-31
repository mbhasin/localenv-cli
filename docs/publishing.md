# Making a CLI Go Viral

## The core insight
People share tools that make them look smart or save them embarrassing amounts of time. Your CLI needs to do one of those two things visibly.

## Things that actually work

**Make the output shareable**
Terminal screenshots travel far on X and Reddit. Your ASCII banner and chalk styling are already doing this right. Double down — make `localenv start` output something people want to screenshot and post.

**The `npx` moment**
The single most viral CLI mechanic is a one-liner someone can paste immediately with no commitment:
```
npx localenv-cli init
```
Put this in every README, every post, every reply. Zero friction = more tries = more word of mouth.

**README as landing page**
Most CLI READMEs are bad. Yours should have a GIF at the top showing the full `init` → `start` flow in 10 seconds. Tools like `vhs` or `asciinema` make this easy. This is the highest ROI thing you can do.

**Target the frustration moment**
Post in threads where developers are complaining about managing multiple services locally. Don't pitch — just say "I built this for the same reason" and drop the npx line.

## Where to post
- **X/Twitter** — terminal GIF + npx one-liner, tag it `#buildinpublic`
- **Reddit** — r/webdev, r/node, r/programming — lead with the problem not the tool
- **Hacker News** — Show HN post, be honest about what's missing, developers respect that
- **Dev.to / Hashnode** — "I built a CLI that does X" posts get decent organic traffic

## What to say
Lead with the problem, not the solution:

> "Tired of opening 4 terminal tabs every morning and running the same commands?" 

Not:

> "localenv is a CLI tool that manages your local services"

## Longer term
- **Integrations** — get into awesome-node lists, awesome-cli lists. These have long tails.
- **VS Code extension** — same idea, bigger audience
- **The Electron app** — a good-looking GUI with a free CLI companion is a strong combo. Ship the GUI and let it pull the CLI along with it.


Exactly, keep those notes in the monorepo. Anything in the CLI repo could leak — even in a private repo, if you ever make it public later or accidentally push to wrong remote, your growth strategy is visible to competitors.
Monorepo is the right place for:

Growth strategy notes
Business logic decisions
Pricing thoughts
Roadmap details
Any "why we built it this way" internal docs

CLI repo should only have what you'd be comfortable being fully public — code, public roadmap, contribution guides, changelog.