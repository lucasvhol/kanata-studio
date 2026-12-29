/** What is printed on the user's keyboard where it differs from a US one. */
class Legends {
  printed = $state<Readonly<Record<string, string>>>({});
}

export const legends = new Legends();
