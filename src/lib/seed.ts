import type { Card, StudySet } from '../types';

let n = 0;
const cards = (pairs: [string, string][]): Card[] => pairs.map(([term, def]) => ({ id: `seed-${++n}`, term, def }));

function mk(id: string, title: string, pairs: [string, string][], o: Partial<StudySet> = {}): StudySet {
  return {
    id,
    ownerId: 'guest',
    ownerName: 'Guest',
    title,
    description: '',
    isPublic: false,
    folderId: null,
    termLang: 'en-US',
    cards: cards(pairs),
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_000_000,
    lastOpened: 0,
    lastTest: null,
    ...o,
  };
}

export function seedSets(): StudySet[] {
  return [
    mk(
      'seed-set-5',
      'Beginner Level Vocabulary - 5',
      [
        ['letter', 'xat / harf'], ['window', 'deraza'], ['family', 'oila'], ['kitchen', 'oshxona'], ['garden', "bog'"],
        ['holiday', "ta'til"], ['doctor', 'shifokor'], ['hospital', 'kasalxona'], ['market', 'bozor'], ['street', "ko'cha"],
        ['morning', 'ertalab'], ['evening', 'kechqurun'], ['weather', 'ob-havo'], ['winter', 'qish'], ['summer', 'yoz'],
        ['bridge', "ko'prik"], ['island', 'orol'], ['pencil', 'qalam'], ['clock', 'soat'], ['journey', 'sayohat'],
      ],
      { lastOpened: 2 }
    ),
    mk(
      'seed-set-2',
      'Beginner Level Vocabulary - 2',
      [
        ['book', 'kitob'], ['pen', 'ruchka'], ['table', 'stol'], ['chair', 'stul'], ['door', 'eshik'], ['school', 'maktab'],
        ['teacher', "o'qituvchi"], ['student', "o'quvchi"], ['notebook', 'daftar'], ['bag', 'sumka'], ['apple', 'olma'],
        ['water', 'suv'], ['bread', 'non'], ['house', 'uy'], ['car', 'mashina'], ['tree', 'daraxt'],
      ],
      { lastOpened: 3, lastTest: 50 }
    ),
    mk(
      'seed-set-1',
      'Intermediate Vocabulary - 1',
      [
        ['knowledge', 'bilim'], ['experience', 'tajriba'], ['opportunity', 'imkoniyat'], ['challenge', 'qiyinchilik'],
        ['achievement', 'yutuq'], ['responsibility', "mas'uliyat"], ['communication', 'muloqot'], ['environment', 'muhit'],
        ['development', 'rivojlanish'], ['technology', 'texnologiya'], ['society', 'jamiyat'], ['research', 'tadqiqot'],
      ],
      { lastOpened: 1, lastTest: 80 }
    ),
  ];
}

/** Public sets shown in search when cloud sync is not configured. */
export function communitySets(): StudySet[] {
  const c = (id: string, title: string, owner: string, description: string, pairs: [string, string][], lang = 'en-US'): StudySet =>
    mk(id, title, pairs, { ownerId: 'community-' + owner, ownerName: owner, isPublic: true, description, termLang: lang, external: true });
  return [
    c('comm-travel', 'Travel English', 'anvar_t', 'Words for the airport and hotel', [
      ['luggage', 'yuk'], ['passport', 'pasport'], ['departure', "jo'nash"], ['arrival', 'kelish'], ['ticket', 'chipta'],
      ['reservation', 'bron qilish'], ['customs', 'bojxona'], ['gate', 'chiqish eshigi'],
    ]),
    c('comm-food', 'Food and Cooking', 'malika_q', 'Kitchen and restaurant vocabulary', [
      ['recipe', 'retsept'], ['ingredient', 'masalliq'], ['boil', 'qaynatmoq'], ['fry', 'qovurmoq'], ['spicy', 'achchiq'],
      ['dessert', 'shirinlik'], ['menu', 'menyu'], ['bill', 'hisob'],
    ]),
    c('comm-it', 'IT Basics', 'dev_sardor', 'Computer and internet terms', [
      ['browser', 'brauzer'], ['password', 'parol'], ['download', 'yuklab olmoq'], ['website', 'veb-sayt'],
      ['keyboard', 'klaviatura'], ['network', 'tarmoq'], ['database', "ma'lumotlar bazasi"], ['update', 'yangilash'],
    ]),
    c('comm-science', 'Science Words', 'nilufar_s', 'School science vocabulary', [
      ['energy', 'energiya'], ['gravity', "tortishish kuchi"], ['atom', 'atom'], ['planet', 'sayyora'], ['experiment', 'tajriba'],
      ['temperature', 'harorat'], ['oxygen', 'kislorod'], ['cell', 'hujayra'],
    ]),
  ];
}
