class Shape {
  #sides;                      // private field

  constructor(name, sides) {
    this.name = name;
    this.#sides = sides;
  }

  get sides() { return this.#sides; }

  describe() { return `${this.name} has ${this.#sides} sides`; }
}

class Square extends Shape {
  constructor(size) {
    super('Square', 4);
    this.size = size;
  }
  get area() { return this.size ** 2; }
}

const square = new Square(5);
console.log(square.describe());
console.log('area:', square.area);
console.log('sides:', square.sides);
