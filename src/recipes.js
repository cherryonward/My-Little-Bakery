export const ingredients = {
  flour: { name: '面粉', image: '面粉.png', color: 0xe9d8b5, shape: 'bag' },
  butter: { name: '黄油', image: '黄油.png', color: 0xf7d27e, shape: 'brick' },
  egg: { name: '鸡蛋', image: '鸡蛋.png', color: 0xc88750, shape: 'eggs' },
  milk: { name: '牛奶', image: '牛奶.png', color: 0xfff2da, shape: 'bottle' },
  sugar: { name: '砂糖', image: '糖.png', color: 0xf9eee0, shape: 'jar' },
  salt: { name: '海盐', image: '盐.png', color: 0xe9cfc0, shape: 'jar' },
  yeast: { name: '干酵母', image: '酵母.png', color: 0xd4ae70, shape: 'jar' },
  water: { name: '水', image: '水更新.png', propImage: '量杯3.png', color: 0x8ac9d4, shape: 'cup' },
  icing: { name: '糖粉', image: '糖粉.png', color: 0xfff9ee, shape: 'jar' },
};

const prepare = (pairs) => pairs.map(([id, amount, name]) => ({
  id, amount, name: name ?? ingredients[id].name, stage: 'mix',
}));

export const recipes = [
  {
    id: 'croissant', name: '法式可颂', english: 'Butter Croissant', french: 'Croissant au beurre',
    description: '层层酥皮裹着黄油香。刚出炉的可颂外层酥脆，内里轻盈柔软。',
    mix: prepare([['flour','250 g','高筋面粉'],['butter','90 g'],['egg','1 枚'],['milk','70 mL'],
      ['sugar','25 g'],['salt','4 g'],['yeast','4 g'],['water','45 mL']]),
    size: [1.23,1.53,1.09], duration: 18, temp: 190, crust: 0xc87227,
    swollen: '可颂蓬松状态.png',
  },
  {
    id: 'sourdough', name: '欧包', english: 'Country Loaf', french: 'Pain de campagne',
    description: '圆润饱满，割纹会在烤箱里慢慢张开，烤出带着麦香的棕金色外壳。',
    mix: prepare([['flour','320 g'],['water','215 mL'],['salt','6 g'],['yeast','3 g']]),
    size: [1.18,1.48,1.18], duration: 20, temp: 220, crust: 0xa95e28,
  },
  {
    id: 'baguette', name: '经典法棍', english: 'French Baguette', french: 'Baguette tradition',
    description: '细长的法棍带着几道斜割纹，烤熟后外壳金黄，切开能闻到面粉的香气。',
    mix: prepare([['flour','280 g'],['water','185 mL'],['salt','5 g'],['yeast','2 g']]),
    size: [1.08,1.36,1.22], duration: 19, temp: 215, crust: 0xce8032,
  },
  {
    id: 'donut', name: '糖粉甜甜圈', english: 'Sugar Donut', french: 'Donut au sucre',
    description: '圆圆的面团在烤箱中鼓起，撒上一层细糖粉，就成了松软甜蜜的下午茶。',
    mix: prepare([['flour','240 g','高筋面粉'],['butter','35 g'],['egg','1 枚'],['milk','95 mL'],
      ['sugar','30 g'],['salt','3 g'],['yeast','4 g'],['water','30 mL']]),
    finish: { id: 'icing', name: '糖粉', amount: '少许', stage: 'finish' },
    size: [1.10,1.38,1.10], duration: 17, temp: 180, crust: 0xd58a3b,
  },
].map((recipe) => ({
  ...recipe,
  photos: ['生面团.png','烤箱初始状态.png',recipe.swollen ?? '烤箱蓬松状态.png','金黄成品.png']
    .map((file) => `assets/${recipe.id}/${file}`),
}));

export const recipeById = Object.fromEntries(recipes.map((recipe) => [recipe.id, recipe]));
export const shoppingList = (recipe) => recipe.finish ? [...recipe.mix, recipe.finish] : recipe.mix;
