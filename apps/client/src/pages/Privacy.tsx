import { Link } from 'react-router-dom';
import { PublicPage } from './PublicPage';

/** The privacy policy (specs 015 and 026). Public for everyone, signed in or not. */
export function Privacy() {
  return (
    <PublicPage privacyInHeader={false} footer="about">
      <article className="nr-policy">
        <Link to="/" className="nr-public__link nr-policy__back">
          ← News reader
        </Link>
        <h1 className="nr-public__title">Privacy policy</h1>
        <section className="nr-policy__section">
          <h2>What we read from Gmail</h2>
          <p>
            If you connect Gmail, News reader asks Google for permission to read and change your
            mail. Google’s permission also covers sending email, but News reader never sends or
            deletes anything. It adds a “News reader” label to your newsletters and updates whether
            they’re marked read. If you turn on Move newsletters out of my inbox in Settings, it
            also takes newsletters from senders you approved out of your inbox and keeps them under
            that label. It checks your incoming mail to find newsletters. Mail that isn’t a
            newsletter is discarded after the check and never stored.
          </p>
          <p>
            The app never looks at mail in Gmail’s Spam folder. Whatever Google filters out as spam
            is never read, checked or stored, and neither is your Trash or the mail you send.
          </p>
          <p>
            Right after you connect, the app on your device spends up to a minute reading the
            senders, subjects and first lines of your newest emails, so newsletters to review show
            up at once. It uses Google’s short-lived permission for this, which stays on your device
            and is never saved; the rest of your last 30 days is checked in the background.
          </p>
          <p>
            When you approve a sender, the app on your device fetches that sender’s newsletters from
            the last 30 days straight away. For this, our server asks Google for a fresh read-only
            permission that lasts about an hour and hands it to your device, which keeps it in
            memory only. The server also checks the size of the newsletters’ web pictures, so your
            device never contacts the senders’ picture servers during the fetch. If you undo the
            approval, what was fetched is deleted.
          </p>
        </section>
        <section className="nr-policy__section">
          <h2>How the app picks newsletters</h2>
          <p>
            The app decides which senders look like newsletters with its own model, which runs on
            its own servers. No outside AI service sees your mail. Nothing is kept about senders it
            does not suggest.
          </p>
          <p>
            If the app missed a newsletter, you can search your Gmail from Review newsletters to add
            it. The search looks at the last 3 months, never Spam or Trash, and runs on your device.
            Nothing is kept about the senders you do not add.
          </p>
        </section>
        <section className="nr-policy__section">
          <h2>Topics and stories</h2>
          <p>
            News reader files news and newsletters under topics, and groups the same story from
            several outlets, with its own model on its own servers. No outside AI service sees your
            mail. The topics of your newsletters are kept for you alone.
          </p>
          <p>
            When you choose Wrong topic or Not the same story, your choice is kept for you. Choices
            on news stories may be used, without your name, to improve the model. Choices on
            newsletters only change what you see and are never used to train it. Each choice is
            deleted with the item.
          </p>
          <p>
            Topic names come from{' '}
            <a href="https://iptc.org/standards/media-topics/">IPTC Media Topics</a>, licensed{' '}
            <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, with a few
            changes.
          </p>
        </section>
        <section className="nr-policy__section">
          <h2>Stories people share on Bluesky</h2>
          <p>
            To find stories an outlet has not posted itself, News reader reads public posts on
            Bluesky and counts how many different people link to each story. It keeps nothing from
            the posts it does not count.
          </p>
          <p>
            It also reads posts about what is trending on Bluesky, for the trend cards in the feed.
            From those it keeps the name of each trend and the links to articles, with the headline,
            summary and picture from each link’s preview. When a link goes to a news site that is
            not in News reader yet, it keeps the name and address of the site and of its Bluesky
            account.
          </p>
          <p>
            For each trend it also keeps these numbers: how many posts Bluesky says it has; how many
            posts News reader read, and how many of those are from the last 15, 30 and 60 minutes;
            their total likes, reposts, replies and quotes; and how many news outlets in it say
            “breaking”.
          </p>
          <p>
            To count each person once, it keeps a scrambled form of their Bluesky account ID for up
            to 7 days, with the time and the headline and summary from the link’s preview. Nobody
            can match it to an account without a secret key that only our server has. After that,
            only the number of people stays. Names, handles and what people wrote are never stored
            or shown.
          </p>
          <p>
            There is one exception. The picture on a story added this way loads from Bluesky, and
            its web address contains the public account ID of one person who shared the story.
          </p>
        </section>
        <section className="nr-policy__section">
          <h2>What we store</h2>
          <p>
            The first time a sender looks like a newsletter, it waits for your decision. Only
            newsletters from senders you approve are stored, and only you can see them unless you
            share one by public link. If you reject a sender, its newsletters are deleted at once,
            except any you saved. While a sender waits for your decision, News reader keeps the
            subject, time and first line of up to five of its newest emails so you can review them;
            they are deleted as soon as you approve or reject the sender. Your Google access
            credential is stored encrypted and is never shown to anyone, including you.
          </p>
        </section>
        <section className="nr-policy__section">
          <h2>Images</h2>
          <p>
            Pictures in newsletters from senders you approve load when you open them, straight from
            the sender’s own servers, so the sender can see that your device asked for a picture,
            and when. Tiny tracking pictures and pictures loaded by a newsletter’s style rules are
            always blocked. To pick a picture for a newsletter’s card in your feed, the app’s server
            also checks the size of its pictures. If you share a newsletter by public link, visitors
            see its pictures hidden until they choose to load them. Rejecting a sender stops its
            pictures from loading.
          </p>
        </section>
        <section className="nr-policy__section">
          <h2>Disconnecting and deleting your data</h2>
          <p>
            Choose Disconnect Gmail in Settings. This immediately deletes the stored credential,
            your Gmail connection, your newsletters (including saved ones) and any email previews.
            You can also remove access at any time in your Google account settings.
          </p>
        </section>
        <section className="nr-policy__section">
          <h2>The “unverified app” warning</h2>
          <p>
            Google shows a warning because this app has not yet been through Google’s review for
            apps that read Gmail. It does not mean anything is wrong with your account. The app is
            limited to a small number of people until the review is complete.
          </p>
        </section>
      </article>
    </PublicPage>
  );
}
