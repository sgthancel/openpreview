export type Recipe = {
  id: string
  name: string
  category: 'Lunch' | 'Dinner' | 'Breakfast'
  time: number
  description: string
  ingredients: string[]
  steps: string[]
  art: string
}

export const recipes: Recipe[] = [
  {
    id: 'garden-bowl', name: 'Lemon garden bowl', category: 'Lunch', time: 20,
    description: 'Crisp vegetables, creamy chickpeas and a bright lemon dressing.',
    ingredients: ['1 cup cooked chickpeas', '1 cucumber', '1 cup cherry tomatoes', '1 lemon', '2 tbsp olive oil', 'A handful of parsley'],
    steps: ['Chop cucumber and tomatoes.', 'Whisk lemon juice and olive oil with a pinch of salt.', 'Toss everything with chickpeas and parsley.'],
    art: 'bowl',
  },
  {
    id: 'tomato-pasta', name: 'Slow Sunday tomato pasta', category: 'Dinner', time: 30,
    description: 'A silky tomato sauce with garlic, basil and a little parmesan.',
    ingredients: ['200 g pasta', '2 cloves garlic', '400 g crushed tomatoes', '2 tbsp olive oil', 'Fresh basil', 'Parmesan to serve'],
    steps: ['Cook pasta in salted water according to the packet.', 'Soften garlic in oil, add tomatoes and simmer 15 minutes.', 'Toss pasta with sauce and finish with basil and parmesan.'],
    art: 'pasta',
  },
  {
    id: 'berry-oats', name: 'Blueberry morning oats', category: 'Breakfast', time: 10,
    description: 'Warm oats with juicy berries, cinnamon and toasted almonds.',
    ingredients: ['1 cup rolled oats', '2 cups milk or water', '1 cup blueberries', '1 tsp cinnamon', '2 tbsp sliced almonds'],
    steps: ['Simmer oats and milk for 5 minutes, stirring.', 'Fold in half the blueberries and cinnamon.', 'Top with remaining berries and almonds.'],
    art: 'oats',
  },
]
