const numbers = [1, 2, 3, 4, 5, 6];

const doubled = numbers.map((n) => n * 2);
const evens = numbers.filter((n) => n % 2 === 0);
const total = numbers.reduce((sum, n) => sum + n, 0);

console.log('doubled:', doubled);
console.log('evens  :', evens);
console.log('total  :', total);
console.log('sorted desc:', [...numbers].sort((a, b) => b - a));
console.log('flat:', [[1, 2], [3, [4]]].flat(2));
