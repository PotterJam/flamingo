defmodule FlamingoWeb.GameModes.Roulette do
  use FlamingoWeb.GameModes.ScribbleFamily,
    id: :constraint_roulette,
    title: "Roulette",
    description: "Draw and guess with a different restriction each turn.",
    guide:
      "Check your restriction before you start drawing. Everyone else races to guess the word. The artist scores for correct guesses too.",
    art: "/images/home/mode-roulette.png",
    theme: %{
      selected: "bg-purple-400",
      lobby: "bg-purple-100",
      game: "bg-purple-100",
      game_text: "text-purple-300",
      banner: "ROULETTE"
    },
    engine_settings: %{game_variant: :constraint_roulette},
    spin: true
end
