# Research

- **Decision**: remove the leaving wait and its on-device record. **Why**: with no wait there is nothing to keep through a reload; the server's list of cards holds unread newsletters only. **Rejected**: a wait of zero, which keeps timer code with nothing to do.
- **Decision**: move the card before the screen is drawn (a layout effect). **Why**: it is never seen greyed on the way back, and the existing code that holds the reader's place already handles a leaving card.
- **Decision**: remember which marks were made after a check began. **Why**: that check may still list the newsletter as unread; before, the card was still held so this could not show.
- **Decision**: keep Earlier in date order. **Why**: Chris's choice (spec, Clarifications).
