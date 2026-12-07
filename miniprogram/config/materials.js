// Original geometric placeholder art; replace after the interaction prototype is validated.
const materials = [
  { id: 'rabbit', label: '小兔', image: '/assets/stickers/rabbit.png', character: true },
  { id: 'bear', label: '小熊', image: '/assets/stickers/bear.png', character: true },
  { id: 'cake', label: '蛋糕', image: '/assets/stickers/cake.png' },
  { id: 'cookie', label: '饼干', image: '/assets/stickers/cookie.png' },
  { id: 'plate', label: '盘子', image: '/assets/stickers/plate.png' },
  { id: 'plant', label: '小花', image: '/assets/stickers/plant.png' },
  { id: 'triangle', label: '三角形', image: '/assets/stickers/triangle.png' },
  { id: 'circle', label: '圆形', image: '/assets/stickers/circle.png' },
  { id: 'table', label: '小桌子', image: '/assets/stickers/table.png' },
  { id: 'chair', label: '小椅子', image: '/assets/stickers/chair.png' },
  { id: 'juice', label: '果汁', image: '/assets/stickers/juice.png' },
  { id: 'strawberry', label: '草莓', image: '/assets/stickers/strawberry.png' },
  { id: 'rectangle', label: '长方形', image: '/assets/stickers/rectangle.png' },
  { id: 'star', label: '星星', image: '/assets/stickers/star.png' }
];
module.exports = { materials, materialIds: materials.map((item) => item.id) };
