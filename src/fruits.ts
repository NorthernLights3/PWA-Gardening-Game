export const fruitColors={
  Apple:'#ed3038',
  Orange:'#ff9224',
  Lemon:'#ffdf32',
  Pear:'#aaca42',
  Coconut:'#995b34',
}
export type Fruit=keyof typeof fruitColors
export const fruits=Object.keys(fruitColors) as Fruit[]
