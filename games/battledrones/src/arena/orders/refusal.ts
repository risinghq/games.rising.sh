export class Refused extends Error {}

export const refuse = (why: string): never => {
  throw new Refused(why);
};
