defmodule FlamingoWeb.GameModes.Teams do
  use FlamingoWeb.GameModes.ScribbleFamily,
    id: :coop,
    title: "Teams",
    description: "Race in pairs to guess the same word.",
    guide:
      "Teams take turns choosing a word. Each artist draws for their teammates. An odd number of players makes one team of three.",
    art: "/images/home/mode-teams.png",
    theme: %{
      selected: "bg-green-400",
      lobby: "bg-green-100",
      game: "bg-green-100",
      game_text: "text-green-300",
      banner: "TEAMS"
    },
    engine: Flamingo.GameModes.Coop
end
