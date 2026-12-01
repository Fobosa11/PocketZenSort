/* Pocket Zen Sort — 30 table themes. UMD, no dependencies. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PZSThemes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // 8 harmonious coin colours in every theme. Coin denominations are fixed,
  // so colour is the only gameplay property and stays readable in every palette.
  const THEMES = [
    {
      name: 'Тёплый орех и латунь', short: 'Орех и латунь',
      bgTop: '#1a110b', bgBottom: '#4a2c18', table: '#5a3a22', table2: '#7a5433',
      well: '#2b1a10', rim: '#b98a4e', accent: '#e8b86d', ink: '#fff4df',
      particle: 'dust', grain: 'wood',
      coins: ['#F2C14E', '#7FB77E', '#E07A5F', '#6FA8BF', '#F4E3C1', '#B38AC9', '#4D7A6A', '#D98E5A']
    },
    {
      name: 'Японский сад и нефрит', short: 'Сад и нефрит',
      bgTop: '#0b1510', bgBottom: '#1f3a2c', table: '#2f4a38', table2: '#4d6b52',
      well: '#14251b', rim: '#8fb98a', accent: '#d8e8c0', ink: '#f2f8e8',
      particle: 'petals', grain: 'wood',
      coins: ['#8FBF8A', '#E8C7C8', '#F0D9A6', '#6C9A8B', '#C85C5C', '#B8A6D9', '#E89A5B', '#F5F0DC']
    },
    {
      name: 'Ночной бархат и розовое золото', short: 'Бархат и розовое золото',
      bgTop: '#0a0714', bgBottom: '#24142f', table: '#1f1a2e', table2: '#3b2a4a',
      well: '#120e1d', rim: '#c98b9a', accent: '#f2b8c6', ink: '#f8ecf4',
      particle: 'stars', grain: 'velvet',
      coins: ['#E8A0B4', '#B8A1E3', '#F3D3A2', '#7FA6C9', '#D98C8C', '#9CCFB5', '#E6D2E8', '#C9A86A']
    },
    {
      name: 'Мрамор и перламутр', short: 'Мрамор и перламутр',
      bgTop: '#161b1f', bgBottom: '#303b40', table: '#cfc9bd', table2: '#ada597',
      well: '#7d766a', rim: '#8fa6a8', accent: '#cfe3e2', ink: '#283033',
      particle: 'dust', grain: 'stone',
      coins: ['#EFE6D8', '#9FB7C4', '#C7A6A0', '#A8C6B2', '#D6C48E', '#B7A6D0', '#8FA3B8', '#E0B58F']
    },
    {
      name: 'Лавандовый рассвет', short: 'Лавандовый рассвет',
      bgTop: '#1c1428', bgBottom: '#4a3a5f', table: '#6b5a7d', table2: '#8a769c',
      well: '#322844', rim: '#c3a7d9', accent: '#ecd9ff', ink: '#faf2ff',
      particle: 'petals', grain: 'linen',
      coins: ['#C9A7E8', '#F2C6D4', '#F6E3B4', '#9CB8E0', '#B8D8C0', '#E0A090', '#D4C0F0', '#A88FC0']
    },
    {
      name: 'Мшистый лес и янтарь', short: 'Лес и янтарь',
      bgTop: '#0d140b', bgBottom: '#26351b', table: '#3a4a2b', table2: '#5b6b3f',
      well: '#1a2412', rim: '#b58a3e', accent: '#f0c86a', ink: '#f6f2dd',
      particle: 'fireflies', grain: 'wood',
      coins: ['#C9A15A', '#7FA05A', '#D98C5A', '#A8C0A0', '#E6D2A8', '#6E8F7A', '#D4B86A', '#9A7A4A']
    },
    {
      name: 'Океанский бриз', short: 'Океанский бриз',
      bgTop: '#07141b', bgBottom: '#153a44', table: '#24505a', table2: '#38717a',
      well: '#0f2930', rim: '#7fc4c9', accent: '#b8f0e8', ink: '#ecffff',
      particle: 'bubbles', grain: 'stone',
      coins: ['#6FD0C8', '#F2D08A', '#8FB8E8', '#E89A8A', '#C9E8D8', '#D8B8E8', '#F4E8C8', '#5A9AA8']
    },
    {
      name: 'Терракота и медь', short: 'Терракота и медь',
      bgTop: '#1d100b', bgBottom: '#4a2417', table: '#74412c', table2: '#945b3f',
      well: '#3a1e13', rim: '#c97b4a', accent: '#f4b183', ink: '#fff0e4',
      particle: 'dust', grain: 'wood',
      coins: ['#D97B4A', '#E8B86A', '#A8C0A0', '#C96A7A', '#F0D8B8', '#8FA8B8', '#B88A5A', '#E8D0A0']
    },
    {
      name: 'Снежная сосна', short: 'Снежная сосна',
      bgTop: '#0a1220', bgBottom: '#20324a', table: '#2b3a4a', table2: '#465a6b',
      well: '#15202b', rim: '#a8c8d8', accent: '#e8f6ff', ink: '#f4fbff',
      particle: 'snow', grain: 'wood',
      coins: ['#B8D8E8', '#E8F0F4', '#8FB8A8', '#C9A8D8', '#F0D0A0', '#7A9AB8', '#D8B8C8', '#A8C0D8']
    },
    {
      name: 'Чайная церемония', short: 'Чайная церемония',
      bgTop: '#14150f', bgBottom: '#333326', table: '#4a4a38', table2: '#6b6b52',
      well: '#24241a', rim: '#b8a878', accent: '#e8d8a8', ink: '#fbf7e8',
      particle: 'steam', grain: 'linen',
      coins: ['#B8C08A', '#E8D8B0', '#C99A6A', '#8FA88A', '#D8B8A8', '#A89A6A', '#E8C8A0', '#7A8A6A']
    },
    {
      name: 'Аметистовая ночь', short: 'Аметистовая ночь',
      bgTop: '#0d071a', bgBottom: '#2a1745', table: '#2e1f4a', table2: '#4b3370',
      well: '#170e29', rim: '#a88ad8', accent: '#e0c8ff', ink: '#f6edff',
      particle: 'stars', grain: 'velvet',
      coins: ['#B88AE8', '#E8C8F0', '#8FA8E8', '#F0D8A8', '#C97AB8', '#7AC8C8', '#E8E0F0', '#9A7AC8']
    },
    {
      name: 'Персиковый сад', short: 'Персиковый сад',
      bgTop: '#1f120e', bgBottom: '#4a2a20', table: '#6b4032', table2: '#8f5a44',
      well: '#331d16', rim: '#e8a080', accent: '#ffd0b0', ink: '#fff4ea',
      particle: 'petals', grain: 'wood',
      coins: ['#F0A080', '#E8C86A', '#A8C08A', '#F0D8C0', '#C97A8A', '#8FB8C8', '#D9A05A', '#B88A7A']
    },
    {
      name: 'Бамбук и нефрит', short: 'Бамбук и нефрит',
      bgTop: '#0c1710', bgBottom: '#1f3522', table: '#35543a', table2: '#547a58',
      well: '#16281a', rim: '#9ac08a', accent: '#d8f0c0', ink: '#f0fae8',
      particle: 'leaves', grain: 'wood',
      coins: ['#8FBF7A', '#E8E0B0', '#C9A05A', '#6FA89A', '#D98A7A', '#B8A8D8', '#F0E8D0', '#557A4A']
    },
    {
      name: 'Медовый закат', short: 'Медовый закат',
      bgTop: '#1d1208', bgBottom: '#4a2a12', table: '#6b4520', table2: '#8f6234',
      well: '#33200f', rim: '#e0a050', accent: '#ffd890', ink: '#fff8e8',
      particle: 'dust', grain: 'linen',
      coins: ['#F2B84A', '#E88A5A', '#C9A0C0', '#8FB8B8', '#F0D8A8', '#D97A6A', '#A8C07A', '#B88A4A']
    },
    {
      name: 'Морская галька', short: 'Морская галька',
      bgTop: '#0e1718', bgBottom: '#26383a', table: '#3a4f50', table2: '#587071',
      well: '#1b2a2b', rim: '#9ab8b8', accent: '#d0e8e8', ink: '#f2fbfb',
      particle: 'bubbles', grain: 'stone',
      coins: ['#A8C8C8', '#7A9AA8', '#D8C8A8', '#B8A8C8', '#8FB89A', '#E0B8A0', '#C8D8D0', '#6A8A8A']
    },
    {
      name: 'Вишнёвый шёлк', short: 'Вишнёвый шёлк',
      bgTop: '#1f0f16', bgBottom: '#4a2030', table: '#5a2b3a', table2: '#7a4352',
      well: '#2b141d', rim: '#e89ab0', accent: '#ffd0dc', ink: '#fff0f5',
      particle: 'petals', grain: 'velvet',
      coins: ['#F0A0B8', '#E8C8D8', '#B8A8D8', '#F0D8A8', '#C97A8A', '#8FB8A8', '#D9A0C0', '#A85A6A']
    },
    {
      name: 'Обсидиан и золото', short: 'Обсидиан и золото',
      bgTop: '#07080b', bgBottom: '#181a22', table: '#1c1e28', table2: '#2e3140',
      well: '#0d0e13', rim: '#c9a25a', accent: '#f0d090', ink: '#faf6ec',
      particle: 'stars', grain: 'stone',
      coins: ['#E8C06A', '#B8B8C8', '#8A7AB8', '#6A9AA8', '#D97A5A', '#E8E0D0', '#A87A4A', '#7A8A9A']
    },
    {
      name: 'Полевые травы', short: 'Полевые травы',
      bgTop: '#10150c', bgBottom: '#2a3a20', table: '#3a4a2b', table2: '#556b3f',
      well: '#1b2415', rim: '#b8c080', accent: '#e8f0b8', ink: '#f8fbe8',
      particle: 'fireflies', grain: 'linen',
      coins: ['#C8D080', '#E8D8A0', '#A8B8D8', '#D98A6A', '#F0E8C8', '#8FA88A', '#C9A05A', '#6A8A5A']
    },
    {
      name: 'Розовый кварц', short: 'Розовый кварц',
      bgTop: '#1f1217', bgBottom: '#4a2a35', table: '#6b4550', table2: '#8a5f6b',
      well: '#33202a', rim: '#e0a8b8', accent: '#ffd8e0', ink: '#fff4f7',
      particle: 'dust', grain: 'stone',
      coins: ['#F0B8C8', '#E8D0D8', '#C9A8D8', '#F0DCC8', '#B88A9A', '#8FB8B8', '#E0A0A0', '#A87A8A']
    },
    {
      name: 'Северное сияние', short: 'Северное сияние',
      bgTop: '#061018', bgBottom: '#123a3a', table: '#183a3a', table2: '#255a55',
      well: '#0c2222', rim: '#6ac8b8', accent: '#b8ffe8', ink: '#f0fffb',
      particle: 'aurora', grain: 'velvet',
      coins: ['#7AE8C8', '#8FB8F0', '#C8A8F0', '#E8F0B0', '#F0D0A8', '#6AC8C8', '#B8E8F0', '#A88AD8']
    },
    {
      name: 'Кленовая роща', short: 'Кленовая роща',
      bgTop: '#1a0f08', bgBottom: '#40200f', table: '#5a3220', table2: '#7a4a2e',
      well: '#2a170d', rim: '#d08a5a', accent: '#ffc890', ink: '#fff6e8',
      particle: 'leaves', grain: 'wood',
      coins: ['#D96A4A', '#E8A85A', '#C9B06A', '#A8B8A8', '#F0D8B8', '#B87A6A', '#8FA8B8', '#E8C080']
    },
    {
      name: 'Сапфировый лёд', short: 'Сапфировый лёд',
      bgTop: '#06101f', bgBottom: '#122a4a', table: '#1f3a5a', table2: '#315578',
      well: '#0d1f33', rim: '#7ab8e8', accent: '#c8e8ff', ink: '#f4faff',
      particle: 'snow', grain: 'stone',
      coins: ['#6AA8E8', '#B8D8F0', '#E8F0F8', '#8F90D8', '#C8E8E8', '#F0D8B0', '#7A8AB8', '#A8C8F0']
    },
    {
      name: 'Мандариновый рай', short: 'Мандариновый рай',
      bgTop: '#1f1408', bgBottom: '#4a2e0f', table: '#6b4a20', table2: '#8f6a32',
      well: '#33230f', rim: '#e8a040', accent: '#ffd080', ink: '#fff8e0',
      particle: 'petals', grain: 'linen',
      coins: ['#F2A83A', '#E8C85A', '#C9D88A', '#F0D8B8', '#D98A6A', '#8FB8A8', '#C97A4A', '#A8B86A']
    },
    {
      name: 'Чернильный вечер', short: 'Чернильный вечер',
      bgTop: '#080a10', bgBottom: '#1a2230', table: '#1f2838', table2: '#303d52',
      well: '#0e131d', rim: '#8a9ab8', accent: '#c8d8f0', ink: '#f2f6fc',
      particle: 'fireflies', grain: 'velvet',
      coins: ['#8FA8C8', '#C8D0D8', '#D8B88A', '#A88AB8', '#7AC8C0', '#E8E0D8', '#B87A7A', '#6A7A9A']
    },
    {
      name: 'Коралловый риф', short: 'Коралловый риф',
      bgTop: '#06161a', bgBottom: '#123a40', table: '#1f4a52', table2: '#2e6a70',
      well: '#0c2a2e', rim: '#6ac8c0', accent: '#b8fff0', ink: '#f0fffc',
      particle: 'bubbles', grain: 'stone',
      coins: ['#F08A6A', '#F2C86A', '#6AD8C8', '#8FB8F0', '#D8A8E8', '#F0E0C8', '#7AC89A', '#C86A8A']
    },
    {
      name: 'Вербеновый луг', short: 'Вербеновый луг',
      bgTop: '#14101f', bgBottom: '#332a4a', table: '#4a3f5f', table2: '#675a80',
      well: '#241f33', rim: '#c0a8e0', accent: '#e8d8ff', ink: '#faf6ff',
      particle: 'petals', grain: 'linen',
      coins: ['#C8A8E8', '#F0C8D8', '#F0E0A8', '#9AC8B8', '#8FA8E0', '#E8A08A', '#B8D88A', '#A88AC0']
    },
    {
      name: 'Лунный камень', short: 'Лунный камень',
      bgTop: '#0b1018', bgBottom: '#222c3a', table: '#2a3545', table2: '#44536a',
      well: '#131c28', rim: '#a8b8d0', accent: '#e0ecff', ink: '#f6faff',
      particle: 'stars', grain: 'stone',
      coins: ['#D8E0F0', '#A8B8D8', '#E8D8C0', '#B8A8D8', '#8FC8C0', '#F0C8D0', '#C8D0A8', '#8A9AB8']
    },
    {
      name: 'Пачули и бронза', short: 'Пачули и бронза',
      bgTop: '#10140b', bgBottom: '#2a351b', table: '#3a4528', table2: '#556238',
      well: '#1b2212', rim: '#a89050', accent: '#e0c880', ink: '#f8f6e8',
      particle: 'leaves', grain: 'wood',
      coins: ['#B8A05A', '#8FA06A', '#D8C890', '#A8B8B0', '#C98A6A', '#6A8A7A', '#E8D8A8', '#8A7A4A']
    },
    {
      name: 'Карамельное кафе', short: 'Карамельное кафе',
      bgTop: '#1a100b', bgBottom: '#40261a', table: '#5a3a28', table2: '#7a5438',
      well: '#2a1a12', rim: '#d0a060', accent: '#ffe0b0', ink: '#fff6ea',
      particle: 'steam', grain: 'wood',
      coins: ['#D89A5A', '#F0C88A', '#A87A5A', '#E8A8A8', '#B8C8A8', '#D8B8D8', '#F0E0C0', '#8A6A4A']
    },
    {
      name: 'Дзен-вершина', short: 'Дзен-вершина',
      bgTop: '#0a1014', bgBottom: '#203040', table: '#2a3a44', table2: '#40545f',
      well: '#142027', rim: '#d8c090', accent: '#ffe8b0', ink: '#fffaf0',
      particle: 'fireflies', grain: 'stone',
      coins: ['#E8C878', '#C8E0D0', '#F0D8C0', '#9AC8D8', '#D8B8C8', '#B8D8A8', '#E8A888', '#A8B8D8']
    }
  ];

  if (THEMES.length !== 30) throw new Error('Need exactly 30 themes, got ' + THEMES.length);
  THEMES.forEach(function (t, i) {
    if (t.coins.length !== 8) throw new Error('Theme ' + i + ' must have 8 coin colours');
  });

  return { THEMES: THEMES };
});
