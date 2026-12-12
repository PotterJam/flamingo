type Paint = (colour: string | null, path: string, width?: number) => void;

const fur = "#fff4d9";
const gold = "#ffbd40";
const red = "#fa363e";
const green = "#18ae78";

export function festive(animal: string, p: Paint) {
  if (animal === "bunny" || animal === "cat" || animal === "axolotl") {
    p(red, "M0 -6Q-10 -15 -9 -4L-8 0L0 -3Q12 5 8 -10Q5 -10 0 -6Z");
    p("#941e46", "M-7 -7L0 -4L-7 -3ZM6 -8L0 -4L7 -3Z", 0);
    p(gold, "M-2 -6L1 -7L3 -4L1 -1H-2Z");
    p(fur, "M-1 -6H1L-1 -4Z", 0);
    return;
  }

  if (animal === "dog" || animal === "duck" || animal === "flamingo") {
    p(red, "M-7 -3Q0 -8 7 -3L7 0Q0 -4 -7 0Z");
    for (const side of [-1, 1]) {
      const x = (n: number) => side * n;
      p(gold, `M${x(4)} -4L${x(7)} -10L${x(4)} -15L${x(8)} -13L${x(9)} -19L${x(11)} -13L${x(13)} -15L${x(15)} -20V-13L${x(10)} -9L${x(6)} -2Z`);
      p(fur, `M${side * 6} -6l${side * 2} -4 0 3Z`, 0);
    }
    return;
  }

  const elf = animal === "pig" || animal === "frog";
  p(elf ? green : red, "M-7 0Q-9 -17 4 -15Q10 -14 12 -9L5 -10L7 0Z");
  p(elf ? "#006653" : "#ae1944", "M-6 -3Q0 -4 1 -12L5 -10L7 0Z", 0);
  p("#fff3b9", "M-6 -6Q-5 -14 2 -14L-3 -11Z", 0);
  p(elf ? red : fur, "M-8 -3Q-1 -6 8 -3L8 2Q1 0 -8 2Z");
  p(elf ? gold : fur, "M9 -11Q14 -15 15 -9Q14 -4 9 -6Q7 -8 9 -11Z");
}
