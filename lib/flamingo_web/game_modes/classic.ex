defmodule FlamingoWeb.GameModes.Classic do
  use FlamingoWeb.GameModes.ScribbleFamily,
    id: :classic,
    title: "Classic",
    description: "Take turns drawing a word while everyone else guesses.",
    guide:
      "Pick a word and draw it without writing letters. Type your guesses in chat. Faster guesses earn more points, and the artist scores when players get it right.",
    art: "/images/home/mode-classic.png",
    theme: %{
      selected: "bg-pink-300",
      lobby: "bg-pink-100",
      game: "bg-pink-200",
      game_text: "text-pink-300",
      banner: "SCRIBBLE"
    },
    engine_settings: %{game_variant: :classic},
    spin: true
end
