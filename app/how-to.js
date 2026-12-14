import { pointsRules as points } from './levels.js';
import { offers, rates } from './pricing.js';

const plus = offers['cs-plus'];
const basic = offers.explorer;

// Keep the guide available on the same screen, including during guest signup.
const topics = [
  {
    id: 'general', name: 'General', color: '#f47762', art: 'disco-detective.png',
    entries: [
      ['Make an account', 'Choose Get started. Pick your age group from the five lion buttons. The detective giraffe shows your group and age range. Choose Correct to continue or Change it to try again.'],
      ['Pick a name', 'Choose a username and open Username color to see how it will look. Enter your password twice, review the Privacy Policy and User Agreement, then check the box if you agree and tap Let’s go!'],
      ['Try a page first', 'Choose Explore as a guest, open Draw and pick a page. Tap Save progress to log in or create an account while your drawing stays open.'],
      ['Come back on another device', 'Wait for your picture to save. Sign in with your original username and password, then open Profile → Gallery. On a shared device, sign out in Profile settings before you leave.'],
    ],
  },
  {
    id: 'exchange', name: 'Points and Exchange', color: '#edaa30', art: 'safari-tokens.svg',
    entries: [
      ['Grow your level', `Start at Level 1. Every ${points.perLevel} points moves you up a level. At Level ${points.prestigeAt}, earn a prestige badge and start again at Level 1. See your progress in Create avatar.`],
      ['Earn points', [
        [points.started, 'Save a page for the first time'],
        [points.finished, 'Mark it finished'],
        [points.complete, 'Color an entire official page for the first time'],
        [points.post, 'Post to Home'],
        [points.reaction, 'React to a post'],
      ]],
      ['Once per page', 'Saving, posting and marking finished each earn points once per page. Coloring an entire official page earns a separate bonus. Blank Canvas counts as one page. Reactions count once per post.'],
      ['Follows and spending', `Your first follow for each collection earns ${points.follow} points. Each regular token spent on art earns ${points.token} points. The points have no cash or purchase value.`],
      ['Use a Wild card 🃏', 'Look for an access code inside participating Color Safari coloring books purchased on Amazon. Tap 🃏 in Exchange to open Wild card in Profile settings. Enter your code, then tap 🃏 to claim your reward. Each code works once per account. Some have a limited number of uses across all artists.'],
      ['Spin for tokens', `Open Profile → Exchange. Accounts start with ${rates.signup} welcome tokens. Spin once a week for 1–5 regular tokens, up to 20 a month. Collect and × both keep the prize. The wheel resets every Monday at 00:00 UTC.`],
      ['Check your balance', 'Regular tokens expire at the start of each month in UTC. Royal Coins don’t expire and carry over from month to month. Save them for exclusive editions when available, or use 10 for a month of CS+. Your level points stay with you. Exchange shows your next reset in local time.'],
      ['Unlock Neon', `Choose Neon under Brush packs or next to Highlight in Draw. Spend ${rates.neonTokens} tokens or ${rates.neonRoyals} Royal Coin once. Your brush stays unlocked on this account.`],
      ['One month of CS+', `Spend ${plus.royalMonthCost} Royal Coins in Monthly plans. Get ${plus.tokens} regular tokens and ${plus.royalCoins} Royal Coin right away, a gold star and better odds of spinning 3–5 tokens. Regular tokens still reset at the start of the month. CS+ lasts one month from activation and never renews automatically.`],
      ['Plan previews', `Explorer Basic will include ${basic.tokens} tokens each month, one text-to-page and one photo-to-page creation per day. CS+ will include two of each per day, extended palettes and one printable greeting card PDF each month. Extra generations will cost ${rates.extraCreation} tokens each. Greeting cards will cost ${rates.greetingCard} tokens each. These creative benefits and USD checkout are coming soon.`],
      ['Shop for supplies', 'In Exchange, tap a palette, brush or medium marked Coming soon. You can preview it for free and unlock it with coins once it launches.'],
      ['Black Light', 'From age 13, open Explore → Black Light. Rent a page for one month for 1 token or own it for life for 1 Royal Coin. Both include coloring and PDF downloads. Find active rentals and purchases in Draw. Purchases also appear in Owned Pages. Rentals never renew automatically. Keep any PDFs you download. Neon is optional and sold separately in Exchange.'],
      ['Inverted', 'Black Light pages start in Normal mode. Color the white lines while the black areas stay black. Fill colors a whole connected line. Use Draw for smaller sections. Switch Inverted on to color the black areas while the lines stay white. Each version keeps its own colors. Saving keeps both versions, and posting shows the one you see.'],
    ],
  },
  {
    id: 'create', name: 'Create page', color: '#8c71c7', art: 'create-teleporter.svg',
    entries: [
      ['Try the preview', 'Open Create in Explore, then type an idea and tap Abracadabra. After the giraffe dances, you’ll see the same retro diner sample every time. The preview costs zero tokens and keeps your prompt on this device.'],
      ['Name your page', 'Give the diner a title and tap Save to Draw. Look under Draw → Create previews to see it again. Tap the thumbnail to open it.'],
      ['Look for the save note', 'For guests and artists under 13, the sample lasts for this visit. Other signed-in artists can return to their named samples on another device.'],
      ['Photo creation', 'Turning a photo into a coloring page is locked for now. Tags and original page generation are also coming soon.'],
    ],
  },
  {
    id: 'explore', name: 'Explore page', color: '#50a578', art: 'studio-palette.webp',
    entries: [
      ['Find a collection', 'Dinosaurs is in every age group. From age 13, Explore shows every collection, with Retro featured for Safari Guides. Empty collections say Coming soon.'],
      ['Create a page', 'Select the Create pencil to try a text prompt and see a sample coloring page.'],
      ['Photo Studio', 'Next to Create, choose Photo Studio. Upload finished line art for free, or copy the instructions or download the PDF. Open your chosen AI and attach your photo. Paste the instructions or attach the PDF alongside the photo, then send. Download the finished PNG and return to Already have my coloring page. Account holders can reopen the private drawing across devices. Guests can print or download it.'],
      ['Preview puzzles', 'Tap Puzzles to see the letter hunt, word searches and color mixing challenges. These puzzle books are coming soon for coins.'],
      ['Find a cause', 'From age 13, open Explore → Awareness and Support. Tap Afghan Women to start coloring. You can save this page and return to it in Profile → Gallery.'],
      ['Read the price', 'A coin with a zero means you can start right away. Look under Draw for the first two free pages of each book. Each Black Light page costs 1 token for a month or 1 Royal Coin for life.'],
      ['Support a cause', 'Contributions are coming soon. Participating pages will name the cause and show how much of a rental goes to it. Color Safari keeps the rest.'],
    ],
  },
  {
    id: 'draw', name: 'Draw', color: '#e17499', art: 'studio-crayon.webp',
    entries: [
      ['Start a picture', 'Open Blank Canvas to draw from scratch or pick a page under Available to Draw Now. Current Projects shows your three most recent works in progress.'],
      ['Color This', 'On another artist’s shared outline, tap 🎨 Color this on the Home post or in the framed preview to save the uncolored page here. In Draw → Color This, tap the saved page to start coloring, or tap − to remove it. On your own shared post, the button opens your original.'],
      ['Upload your page', 'Below Blank Canvas, tap Upload your page. Preview the outline, give it a permanent title, and tap Save to My Pages to start coloring. My Pages keeps the untouched outline so you can start a fresh version anytime.'],
      ['Pick a color', 'Open the palette menu to choose a color grid, paints, piano keys, pastels, mixing slab or hex code. Tap the current color to edit its code. To match part of your picture, choose the eyedropper and tap the page.'],
      ['Try a new texture', 'Choose a brush, then a coloring mode. Fill colors a closed shape, Draw follows your stroke and Highlight adds a lighter layer. On a phone, switch between Palette and Brushes. Tap the down arrow to make more room for your picture.'],
      ['Draw with Neon', 'Choose a color, select Neon beside Highlight, then draw a glowing line. In full screen, open the small tools menu and tap the lightning bolt.'],
      ['Get a closer look', 'Pinch with two fingers to zoom and slide them together to move the page. Use + or − below the page to zoom. Tap the percentage to fit the whole page again. With a mouse, hold Space and drag to move. In full screen, use the up arrow to change tools.'],
      ['Aim for 100%', 'Color every open space. To keep an area white, select white and color it in. Untouched paper stays uncounted. On pages with Guides, turn on Reference to see a finished example or Color by number to follow a color key.'],
      ['Fix a mark', 'The curved arrow undoes one edit. Choose Eraser and Draw to erase a stroke, or Highlight to soften it. Clean page asks before clearing the whole picture.'],
      ['Save or share', 'Choose Save progress and wait for confirmation. To add a title or tags, choose Post to Home feed. You can print, download or email a copy from the preview. If an official page needs more color, the posting preview will tell you. Uploaded pages and blank-canvas drawings can be posted at any stage.'],
    ],
  },
  {
    id: 'read', name: 'Read', color: '#549dd2', art: 'jungle-cover.jpg',
    entries: [
      ['Page numbers', 'Coloring pages start at 1. Covers and other sheets use Roman numerals like I, II and III. Only coloring pages count toward the book total and rental price.'],
      ['Stories are coming soon', 'Each episode will pick up where the last one ended. Until the first story arrives, open Draw to color the Jungle Safari pages.'],
      ['Follow a story', 'Favorites will show your next scheduled episode and release date. Look for the latest available cover below the upcoming episodes.'],
      ['Find an episode', 'Use Sort by in Trending to browse by date, popularity, difficulty or genre. Open Owned to return to episodes you can read and color.'],
    ],
  },
  {
    id: 'profile', name: 'Profile', color: '#df8350', art: 'disco-giraffe-0001.webp',
    entries: [
      ['Find your pictures', 'Choose Continue coloring to pick up your latest drawing. In Gallery, open My Pages for versions of your uploads or Color This for finished and posted versions of other artists’ outlines. In progress, Completed and Favorites include your other drawings too. Tap the star to keep a picture in Favorites.'],
      ['Finish a picture', 'Tap Mark finished when you like the result, even if some paper is still blank. Your first finished picture earns Disco Giraffe #0001. Reopen a saved draft with Move to in progress.'],
      ['Make a personal avatar', 'Open Edit profile → Create avatar. Pick a face, hair, colors and accessories, then tap Save avatar. The Avatar Shop is coming soon. Choose an animal emoji in Settings for your artist page. Active Explorer Basic and CS+ members get bubble lettering for their names.'],
      ['Visit your artist page', 'Tap your name to open statistics, accolades, cards and owned art. Open Personal Creations and enter your six-digit code to see your private portrait there. Tap Lock again when you’re done.'],
    ],
  },
  {
    id: 'home', name: 'Home feed', color: '#b572bd', art: 'studio-paint.webp',
    entries: [
      ['Post a picture', 'Sign in, open a picture in Draw and tap Post to Home feed. Check the preview, add an optional title and tags, then choose Post to Home. Kinder and Explorer see posts from ages 0–12. Adventurer and Seeker see posts from all ages. Safari Guides see posts from other Guides. Feed admins can see and share with every group. You can share uploaded pages and blank-canvas drawings at any stage. Keep artwork, titles and tags suitable for all ages. Leave out violence, nudity and sexual content.'],
      ['Share your outlines', 'When posting a black-and-white coloring page you uploaded, leave the sharing switch on to offer the blank original. Turn it off to keep the original private. Give each version its own post title. When someone posts a remix, Home credits the original artist and names the remixer. To change sharing later, choose Color this settings on your post.'],
      ['Your posts', 'Open Posts in Profile for private like counts and Delete post. Titles, captions and tags are final when you publish. Removing a post from Home keeps the drawing in Gallery.'],
      ['React', 'Tap 💓 to like artwork or choose another emoji. Each tap gives a quick animation. Each artist has one reaction per post. Look in Profile → Notifications for reactions to your posts.'],
      ['Share a copy', 'Tap Share to send a copy of the artwork with your device. Choose where it goes. If your device can’t share directly, you’ll get a download. For more options, tap View artwork and choose Print, Download or Email.'],
    ],
  },
  {
    id: 'settings', name: 'Settings', color: '#48a69e', art: 'studio-eraser.webp',
    entries: [
      ['Edit your profile', 'Open the gear on Profile to change your display name or animal, then tap Save profile. Use your original username to log in.'],
      ['Loading sound', 'Open Profile → Settings → Sounds. Loading sound starts on. Turn it off here to mute the giraffe loading screens in this browser.'],
      ['Set a private code', 'Choose Create unlock code for Personal Creations. Enter the same six digits twice. Keep the code safe. You can set it once, and five incorrect attempts pause unlocking for 15 minutes.'],
      ['Require an exit code', 'For ages 0–12, a grown-up can turn on Require exit code here or during signup. It starts off for existing accounts. The code protects signing out and opening outside links. Enter the current three digits to turn it off and clear the code. To turn it back on, choose a code again.'],
      ['Stay in one app', 'For device-wide protection on iPhone or iPad, open Color Safari from the Home Screen and use Guided Access. On Android, pin the installed app and require the device lock to unpin it.'],
      ['Keep access to your account', 'For username accounts, choose Create recovery code and store it privately. To use it, choose Forgot password? at login. Make a new code after using it or changing your password.'],
      ['Redeem a Wild card', 'At the bottom of Settings, enter your book’s access code and tap 🃏. Capital letters are optional. Check Profile or Exchange for your new token and Royal Coin balances.'],
      ['Leave a shared device', 'Wait for the last save to finish, then choose Sign out. When you return, log in with the same account to find your work.'],
    ],
  },
  {
    id: 'agreements', name: 'User agreements', color: '#849d4b', art: 'studio-pencil.webp',
    entries: [
      ['During signup', 'Read the Privacy Policy and User Agreement before signing up. Choose a nickname without personal details and check the agreement box only if you agree.'],
      ['Privacy and family help', 'Open Privacy Policy from the start screen or Profile settings. Parents can email colorsafari@protonmail.com to review, correct or remove a child’s information.'],
      ['Future purchases', 'USD checkout is coming soon. You can use your existing balance for Neon and a month of CS+. Check the cost and confirm before spending.'],
    ],
  },
];

const bookIcon = `<svg viewBox="0 0 32 28" width="24" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
  <path d="M2 5q8-3 14 2 7-5 14-2v18q-8-2-14 2-7-4-14-2Z" fill="#ffda6e"/>
  <path d="M4 2q8-1 12 4 5-5 12-4v18q-7-1-12 3-5-4-12-3Z" fill="#fffdf1"/>
  <path d="M16 6v17M7 8l5 1m-5 3 5 1m8-4 5-1m-5 5 5-1"/>
</svg>`;

export function createHowTo() {
  const guide = document.createElement('dialog');
  guide.id = 'how-to';
  guide.setAttribute('aria-labelledby', 'how-to-title');
  guide.innerHTML = `
    <header><h2 id="how-to-title">${bookIcon}How To</h2>
      <button type="button" aria-label="Close How To" autofocus>×</button>
    </header>
    <div class="guide-contents">
      <div role="tablist" aria-label="How To topics" aria-orientation="vertical"></div>
      <div class="guide-pages"></div>
    </div>`;
  document.body.append(guide);
  const list = guide.querySelector('[role="tablist"]');
  const pages = guide.querySelector('.guide-pages');
  const close = guide.querySelector('header button');
  close.addEventListener('click', () => guide.close());

  const tabs = topics.map(({ id, name, color, art, entries }) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.id = 'guide-tab-' + id;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', 'guide-page-' + id);
    tab.style.setProperty('--tab-color', color);
    tab.textContent = name;
    list.append(tab);

    const page = document.createElement('section');
    page.id = 'guide-page-' + id;
    page.setAttribute('role', 'tabpanel');
    page.setAttribute('aria-labelledby', tab.id);
    page.tabIndex = 0;
    page.style.setProperty('--tab-color', color);
    page.innerHTML = `<img src="assets/${art}" alt="" loading="lazy"><h3>${name}</h3>`;
    for (const [title, body] of entries) {
      const heading = document.createElement('h4');
      heading.textContent = title;
      page.append(heading);
      if (Array.isArray(body)) {
        const awards = document.createElement('dl');
        for (const [value, activity] of body) {
          const term = document.createElement('dt');
          term.textContent = activity;
          const reward = document.createElement('dd');
          reward.textContent = '+' + value;
          awards.append(term, reward);
        }
        page.append(awards);
      } else {
        const paragraph = document.createElement('p');
        paragraph.textContent = body;
        page.append(paragraph);
      }
    }
    pages.append(page);
    tab.addEventListener('click', () => select(id));
    return { id, tab, page };
  });

  function select(id) {
    for (const item of tabs) {
      const selected = item.id === id;
      item.tab.setAttribute('aria-selected', String(selected));
      item.tab.tabIndex = selected ? 0 : -1;
      item.page.hidden = !selected;
      if (selected) {
        item.page.scrollTop = 0;
        item.tab.focus({ preventScroll: true });
        item.tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }
  }

  list.addEventListener('keydown', event => {
    const index = tabs.findIndex(item => item.tab === event.target);
    if (index < 0) return;
    const target = {
      ArrowDown: (index + 1) % tabs.length,
      ArrowUp: (index + tabs.length - 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    select(tabs[target].id);
  });

  function shortcut(topic) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'how-to-link';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', guide.id);
    button.innerHTML = bookIcon + 'How To';
    button.addEventListener('click', () => {
      const id = typeof topic === 'function' ? topic() : topic;
      guide.showModal();
      select(id);
    });
    return button;
  }

  document.querySelector('.artist-top-actions').prepend(shortcut('profile'));
  document.getElementById('about-how-to').append(shortcut('general'));
  document.getElementById('account-panel').append(shortcut(() => {
    const details = document.querySelector('#signup-view:not([hidden]) #signup-details-form:not([hidden])');
    return details ? 'agreements' : 'general';
  }));
  document.getElementById('artist-settings').append(shortcut('settings'));
  const drawHelp = shortcut('draw');
  drawHelp.setAttribute('aria-label', 'How To');
  drawHelp.title = 'How To';
  document.querySelector('.studio-header-actions').prepend(drawHelp);

  return { reset() { if (guide.open) guide.close(); } };
}
