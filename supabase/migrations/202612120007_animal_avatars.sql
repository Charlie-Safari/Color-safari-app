-- Match the avatar keys offered by app/animal-avatars.js.
begin;
alter table public.safari_artists drop constraint safari_artists_avatar_check;
alter table public.safari_artists add constraint safari_artists_avatar_check check (avatar in (
  'grinning-cat', 'grinning-cat-with-smiling-eyes', 'cat-with-tears-of-joy', 'smiling-cat-with-heart-eyes', 'cat-with-wry-smile',
  'kissing-cat', 'weary-cat', 'crying-cat', 'pouting-cat',
  'see-no-evil-monkey', 'hear-no-evil-monkey', 'speak-no-evil-monkey',
  'monkey-face', 'monkey', 'gorilla', 'orangutan', 'dog-face',
  'dog', 'guide-dog', 'service-dog', 'poodle', 'wolf',
  'fox', 'raccoon', 'cat-face', 'cat', 'black-cat',
  'lion', 'tiger-face', 'tiger', 'leopard', 'horse-face',
  'moose', 'donkey', 'horse', 'unicorn', 'zebra',
  'deer', 'bison', 'cow-face', 'ox', 'water-buffalo',
  'cow', 'pig-face', 'pig', 'boar', 'pig-nose',
  'ram', 'ewe', 'goat', 'camel', 'two-hump-camel',
  'llama', 'giraffe', 'elephant', 'mammoth', 'rhinoceros',
  'hippopotamus', 'mouse-face', 'mouse', 'rat', 'hamster',
  'rabbit-face', 'rabbit', 'chipmunk', 'beaver', 'hedgehog',
  'bat', 'bear', 'polar-bear', 'koala', 'panda',
  'sloth', 'otter', 'skunk', 'kangaroo', 'badger',
  'paw-prints',
  'turkey', 'chicken', 'rooster', 'hatching-chick', 'baby-chick',
  'front-facing-baby-chick', 'bird', 'penguin', 'dove', 'eagle',
  'duck', 'swan', 'owl', 'dodo', 'feather',
  'flamingo', 'peacock', 'parrot', 'wing', 'black-bird',
  'goose', 'phoenix',
  'frog',
  'crocodile', 'turtle', 'lizard', 'snake', 'dragon-face',
  'dragon', 'sauropod', 't-rex',
  'spouting-whale', 'whale', 'dolphin', 'orca', 'seal',
  'fish', 'tropical-fish', 'blowfish', 'shark', 'octopus',
  'spiral-shell', 'coral', 'jellyfish', 'crab', 'lobster',
  'shrimp', 'squid', 'oyster',
  'snail', 'butterfly', 'monarch-butterfly', 'bug', 'ant',
  'honeybee', 'beetle', 'lady-beetle', 'cricket', 'cockroach',
  'spider', 'spider-web', 'scorpion', 'mosquito', 'fly',
  'worm', 'microbe'
));
commit;
