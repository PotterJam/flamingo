defmodule Flamingo.GameModes.Chameleon.Hotel do
  @moduledoc """
  The Flamingo Hotel, Hide & Seek's map: one floor of rooms off a corridor, with a
  lobby, a lounge, a snowy pool courtyard, a guest room, a spa and a kitchen.

  Clients draw every wall and piece of furniture from `build/1` and bump into them;
  the server keeps the routes an AI seeker walks between rooms, and the spots where
  AI hiders tuck themselves away.
  """

  @height 3.4
  @half_x 18.0
  @half_z 14.0
  @poses %{
    "stand" => [0.71, 0.05, 0.05],
    "perch" => [0.52, 0.05, 0.18],
    "tuck" => [0.30, 0.04, 0.28]
  }

  @outside "#e9b8a8"
  @snow "#f1f5f9"
  @ice "#a5d8f0"
  @walls %{
    lobby: "#fce7f3",
    lounge: "#2f5d50",
    pool: "#fda4af",
    hall: "#f6dcae",
    room: "#bfe9e0",
    spa: "#dbeafe",
    kitchen: "#fef3c7"
  }

  @rooms [
    %{name: "lobby", x: [-7, 7], z: [0, 14], floor: "#f2e4d4", ceiling: true},
    %{name: "lounge", x: [-18, -7], z: [0, 14], floor: "#8a5a2b", ceiling: true},
    %{name: "pool", x: [7, 18], z: [0, 14], floor: @snow, ceiling: false},
    %{name: "hall", x: [-18, 18], z: [-4, 0], floor: "#b83a66", ceiling: true},
    %{name: "room", x: [-18, -6], z: [-14, -4], floor: "#7fbfb0", ceiling: true},
    %{name: "spa", x: [-6, 6], z: [-14, -4], floor: "#eef2f7", ceiling: true},
    %{name: "kitchen", x: [6, 18], z: [-14, -4], floor: "#e7e5e4", ceiling: true}
  ]
  @x_walls [
    {-14, [{-18, -6, :room, :out}, {-6, 6, :spa, :out}, {6, 18, :kitchen, :out}]},
    {-4,
     [
       {-18, -13, :hall, :room},
       {-11.5, -6, :hall, :room},
       {-6, -0.75, :hall, :spa},
       {0.75, 6, :hall, :spa},
       {6, 11.5, :hall, :kitchen},
       {13, 18, :hall, :kitchen}
     ]},
    {0,
     [
       {-18, -12.5, :lounge, :hall},
       {-11, -7, :lounge, :hall},
       {-7, -2, :lobby, :hall},
       {2, 7, :lobby, :hall},
       {7, 11.75, :pool, :hall},
       {13.25, 18, :pool, :hall}
     ]},
    {14, [{-18, -7, :out, :lounge}, {-7, 7, :out, :lobby}, {7, 18, :out, :pool}]}
  ]

  @z_walls [
    {-18, [{-14, -4, :room, :out}, {-4, 0, :hall, :out}, {0, 14, :lounge, :out}]},
    {18, [{-14, -4, :out, :kitchen}, {-4, 0, :out, :hall}, {0, 14, :out, :pool}]},
    {-7, [{0, 6, :lobby, :lounge}, {8.5, 14, :lobby, :lounge}]},
    {7, [{0, 6, :pool, :lobby}, {8.5, 14, :pool, :lobby}]},
    {-6, [{-14, -4, :spa, :room}]},
    {6, [{-14, -4, :kitchen, :spa}]}
  ]

  @pi :math.pi()
  @gold "#d4a72c"
  @pink "#f472b6"
  @teal "#2dd4bf"
  @wood "#9a6334"
  @dark "#6b3f1f"
  @white "#fafaf9"
  @cream "#fdf2e9"
  @leaf ["#3f8f3f", "#5fae4f"]
  @pine ["#166534", "#15803d"]
  @red "#dc2626"
  @furniture [
    {"desk", [-3.5, 0, 2.6], 0, [3.4, 1.1, 0.8], [@pink, @gold, @cream]},
    {"cubbies", [-3.5, 1.0, 0.3], 0, [2.4, 1.8, 0.4], [@wood, @dark, @cream]},
    {"neon", [3.5, 1.6, 0.13], 0, [2.0, 1.2, 0.06], [@pink, "#fbcfe8"]},
    {"rug", [3.2, 0, 9.6], 0, [4.4, 0.02, 5.0], [@teal, @cream]},
    {"sofa", [3.2, 0, 8.0], 0, [2.4, 0.9, 0.9], ["#db2777", "#9d174d"]},
    {"sofa", [3.2, 0, 11.2], @pi, [2.4, 0.9, 0.9], ["#db2777", "#9d174d"]},
    {"coffee", [3.2, 0, 9.6], 0, [1.3, 0.45, 0.7], [@gold, @cream]},
    {"armchair", [-3.6, 0, 9.0], @pi / 2, [0.95, 0.95, 0.9], [@teal, "#0f766e"]},
    {"armchair", [-3.6, 0, 11.2], @pi / 2, [0.95, 0.95, 0.9], [@teal, "#0f766e"]},
    {"sidetable", [-3.6, 0, 10.1], 0, [0.5, 0.6, 0.5], [@gold, @cream]},
    {"xmastree", [-5.6, 0, 12.6], 0, [0.8, 3.0, 0.8], @pine ++ [@red, @gold, @white]},
    {"gift", [-4.45, 0, 12.2], 0.3, [0.5, 0.4, 0.5], [@red, @gold]},
    {"gift", [-4.5, 0, 13.25], -0.2, [0.6, 0.35, 0.45], [@teal, @white]},
    {"gift", [-5.4, 0, 11.45], 0.6, [0.4, 0.5, 0.4], [@pink, @red]},
    {"wreath", [0, 2.95, 13.85], @pi, [0.7, 0.7, 0.1], [List.first(@pine), @red]},
    {"wreath", [-13.8, 2.3, 13.85], @pi, [0.7, 0.7, 0.1], [List.first(@pine), @red]},
    {"plant", [6.3, 0, 13.3], 0, [0.9, 1.9, 0.9], [@gold | @leaf]},
    {"plant", [6.3, 0, 0.7], 0, [0.9, 1.9, 0.9], [@gold | @leaf]},
    {"chandelier", [0, 2.45, 7.5], 0, [1.6, 0.95, 1.6], [@gold, @cream]},
    {"clock", [-6.5, 0, 1.0], @pi / 2, [0.6, 2.2, 0.45], [@dark, @cream, @gold]},
    {"trolley", [5.6, 0, 3.0], 0, [1.2, 1.9, 0.7], [@gold, "#b91c1c", @teal, "#78350f"]},
    {"doors", [0, 0, 13.87], @pi, [2.4, 2.6, 0.06], [@gold, "#bae6fd"]},
    {"window", [-4.5, 1.0, 13.87], @pi, [1.6, 1.6, 0.06], [@white, "#bae6fd"]},
    {"window", [4.5, 1.0, 13.87], @pi, [1.6, 1.6, 0.06], [@white, "#bae6fd"]},
    {"painting", [-6.87, 1.7, 4.0], @pi / 2, [1.2, 0.9, 0.05], [@gold, @teal, @pink]},
    {"statue", [-2.4, 1.1, 2.6], 2.6, [0.4, 0.9, 0.4], [@gold]},
    {"bar", [-16.2, 0, 7.0], @pi / 2, [5.0, 1.1, 0.8], [@dark, @gold, "#3b2412"]},
    {"bottles", [-17.72, 1.0, 7.0], @pi / 2, [3.6, 1.6, 0.35], [@dark, @teal, "#16a34a", @gold]},
    {"stool", [-15.1, 0, 5.2], 0, [0.45, 0.75, 0.45], [@gold, "#db2777"]},
    {"stool", [-15.1, 0, 7.0], 0, [0.45, 0.75, 0.45], [@gold, "#db2777"]},
    {"stool", [-15.1, 0, 8.8], 0, [0.45, 0.75, 0.45], [@gold, "#db2777"]},
    {"piano", [-10.2, 0, 11.4], 0.3, [1.5, 1.0, 2.0], ["#111827", @white]},
    {"fireplace", [-13.8, 0, 13.6], @pi, [2.2, 1.5, 0.7], ["#e7e5e4", "#374151", "#f97316"]},
    {"bookshelf", [-16.6, 0, 13.68], @pi, [2.0, 2.4, 0.5], [@dark, "#b91c1c", @teal, @gold]},
    {"rug", [-9.3, 0, 3.6], 0, [2.4, 0.02, 3.2], ["#7c2d12", @gold]},
    {"armchair", [-9.3, 0, 2.5], 0, [0.95, 0.95, 0.9], ["#b45309", "#78350f"]},
    {"armchair", [-9.3, 0, 4.7], @pi, [0.95, 0.95, 0.9], ["#b45309", "#78350f"]},
    {"sidetable", [-9.3, 0, 3.6], 0, [0.5, 0.6, 0.5], [@dark, @cream]},
    {"floorlamp", [-7.7, 0, 1.0], 0, [0.45, 1.7, 0.45], [@gold, "#fde68a"]},
    {"plant", [-7.8, 0, 13.3], 0, [0.9, 1.9, 0.9], [@gold | @leaf]},
    {"painting", [-15.0, 1.8, 0.13], 0, [1.4, 1.0, 0.05], [@gold, "#0f766e", @pink]},
    {"pendant", [-12.5, 2.75, 7.5], 0, [0.6, 0.65, 0.6], [@gold, "#fde68a"]},
    {"pool", [12.6, 0, 9.0], 0, [5.6, 0.3, 6.0], [@ice, @white]},
    {"ring", [11.4, 0.02, 7.6], 0, [0.9, 0.2, 0.9], [@pink]},
    {"lounger", [16.9, 0, 2.6], 0, [0.8, 0.5, 2.0], [@white, @pink, @snow]},
    {"lounger", [16.9, 0, 5.6], 0, [0.8, 0.5, 2.0], [@white, @teal, @snow]},
    {"parasol", [16.9, 0, 4.1], 0, [2.4, 2.5, 2.4], [@pink, @cream, @snow]},
    {"snowman", [14.5, 0, 2.0], 0.4, [0.9, 1.7, 0.9], [@snow, "#111827", "#f97316", @red]},
    {"snowman", [8.4, 0, 5.0], -0.9, [0.7, 1.3, 0.7], [@snow, "#111827", "#f97316", @teal]},
    {"drift", [11.0, 0, 0.7], 0, [2.2, 0.5, 1.0], [@snow]},
    {"drift", [17.2, 0, 9.0], @pi / 2, [2.4, 0.6, 1.0], [@snow]},
    {"drift", [7.8, 0, 11.3], @pi / 2, [1.6, 0.45, 0.9], [@snow]},
    {"plant", [8.0, 0, 13.3], 0, [0.9, 1.9, 0.9], ["#e7e5e4" | @leaf]},
    {"plant", [17.3, 0, 13.3], 0, [0.9, 1.9, 0.9], ["#e7e5e4" | @leaf]},
    {"plant", [17.3, 0, 0.7], 0, [0.9, 1.9, 0.9], ["#e7e5e4" | @leaf]},
    {"planter", [12.6, 0, 13.5], 0, [5.0, 1.1, 0.7], ["#a8a29e" | @leaf]},
    {"towels", [8.0, 0, 0.55], 0, [0.9, 0.9, 0.5], [@white, @pink, @teal]},
    {"ball", [16.6, 0, 12.4], 0, [0.5, 0.5, 0.5], [@pink, "#facc15", "#38bdf8", @white]},
    {"statue", [14.2, 0, 10.6], 1.0, [0.4, 0.9, 0.4], [@pink]},
    {"statue", [7.7, 0, 9.4], -0.6, [0.4, 0.9, 0.4], [@pink]},
    {"rug", [0, 0, -2], 0, [34, 0.02, 1.4], ["#9d174d", @gold]},
    {"console", [-8, 0, -3.65], 0, [1.4, 0.85, 0.45], [@dark, @gold]},
    {"vase", [-8.3, 0.85, -3.65], 0, [0.35, 0.6, 0.35], [@teal]},
    {"console", [8, 0, -3.65], 0, [1.4, 0.85, 0.45], [@dark, @gold]},
    {"vase", [8.3, 0.85, -3.65], 0, [0.35, 0.6, 0.35], [@pink]},
    {"icemaker", [4.0, 0, -3.6], 0, [0.8, 1.5, 0.6], ["#d6d3d1", "#60a5fa"]},
    {"cart", [-4.0, 0, -0.5], @pi, [1.2, 1.1, 0.6], ["#9ca3af", @white, "#fbcfe8"]},
    {"plant", [-17.3, 0, -2.0], 0, [0.9, 1.9, 0.9], [@gold | @leaf]},
    {"plant", [17.3, 0, -2.0], 0, [0.9, 1.9, 0.9], [@gold | @leaf]},
    {"painting", [-15.5, 1.7, -3.87], 0, [1.2, 0.9, 0.05], [@gold, @pink, @teal]},
    {"painting", [15.5, 1.7, -3.87], 0, [1.2, 0.9, 0.05], [@gold, "#fde68a", @pink]},
    {"painting", [5.0, 1.7, -0.13], @pi, [1.2, 0.9, 0.05], [@gold, "#38bdf8", @pink]},
    {"painting", [-9.0, 1.7, -0.13], @pi, [1.2, 0.9, 0.05], [@gold, "#86efac", @pink]},
    {"pendant", [-9.0, 2.75, -2.0], 0, [0.6, 0.65, 0.6], [@gold, "#fde68a"]},
    {"pendant", [9.0, 2.75, -2.0], 0, [0.6, 0.65, 0.6], [@gold, "#fde68a"]},
    {"bed", [-12.0, 0, -11.7], 0, [2.2, 1.0, 2.4], [@white, @teal, @dark, @pink]},
    {"nightstand", [-13.6, 0, -13.5], 0, [0.55, 0.6, 0.5], [@dark, @gold]},
    {"nightstand", [-10.4, 0, -13.5], 0, [0.55, 0.6, 0.5], [@dark, @gold]},
    {"tablelamp", [-13.6, 0.6, -13.5], 0, [0.35, 0.55, 0.35], [@gold, "#fde68a"]},
    {"tablelamp", [-10.4, 0.6, -13.5], 0, [0.35, 0.55, 0.35], [@gold, "#fde68a"]},
    {"wardrobe", [-17.5, 0, -6.8], @pi / 2, [1.6, 2.2, 0.8], [@wood, @dark, @gold]},
    {"writingdesk", [-6.45, 0, -10.0], -@pi / 2, [1.4, 0.78, 0.6], [@wood, @dark]},
    {"chair", [-7.2, 0, -10.0], @pi / 2, [0.5, 0.9, 0.5], [@wood, @teal]},
    {"window", [-17.87, 1.0, -11.0], @pi / 2, [1.6, 1.6, 0.06], [@white, "#bae6fd"]},
    {"curtains", [-17.55, 0, -11.0], @pi / 2, [2.4, 3.0, 0.7], [@pink, @gold]},
    {"suitcase", [-16.4, 0, -4.7], 0.2, [0.8, 0.55, 0.35], [@teal, @gold]},
    {"rug", [-12.0, 0, -9.3], 0, [3.0, 0.02, 2.0], [@pink, @cream]},
    {"floorlamp", [-17.4, 0, -13.4], 0, [0.45, 1.7, 0.45], [@gold, "#fde68a"]},
    {"painting", [-12.0, 2.2, -13.87], 0, [1.6, 0.8, 0.05], [@gold, "#fde68a", @pink]},
    {"pendant", [-12.0, 2.75, -8.0], 0, [0.6, 0.65, 0.6], [@gold, "#fde68a"]},
    {"bathtub", [3.6, 0, -12.9], 0, [1.9, 0.75, 0.95], [@white, @gold]},
    {"rug", [3.6, 0, -11.8], 0, [1.2, 0.02, 0.6], [@teal, @white]},
    {"toilet", [-5.3, 0, -13.35], 0, [0.5, 0.8, 0.65], [@white, "#e5e7eb"]},
    {"vanity", [-1.8, 0, -13.65], 0, [1.4, 0.9, 0.6], [@white, @teal, @gold]},
    {"mirror", [-1.8, 1.4, -13.87], 0, [1.0, 0.9, 0.05], [@gold, "#bae6fd"]},
    {"statue", [-1.2, 0.9, -13.65], 0.4, [0.4, 0.9, 0.4], [@white]},
    {"towelshelf", [5.65, 0, -8.0], -@pi / 2, [1.0, 1.8, 0.45], [@white, @pink, @teal, @gold]},
    {"basket", [-5.4, 0, -4.7], 0, [0.55, 0.6, 0.55], ["#d6c29a"]},
    {"fern", [5.45, 0, -4.6], 0, [0.7, 1.0, 0.7], [@white | @leaf]},
    {"painting", [-5.87, 1.7, -9.0], @pi / 2, [1.2, 0.9, 0.05], [@gold, "#bae6fd", @pink]},
    {"pendant", [0, 2.75, -9.0], 0, [0.6, 0.65, 0.6], [@gold, "#fde68a"]},
    {"counter", [9.6, 0, -13.6], 0, [4.6, 0.95, 0.7], [@white, @teal, "#a8a29e"]},
    {"stove", [12.6, 0, -13.6], 0, [0.9, 0.95, 0.7], ["#374151", "#d6d3d1"]},
    {"fridge", [17.35, 0, -13.5], 0, [1.1, 2.0, 0.8], [@pink, @white]},
    {"openshelf", [9.6, 1.6, -13.8], 0, [4.0, 0.95, 0.35], [@wood, @gold, @teal, "#ef4444"]},
    {"statue", [7.8, 0.95, -13.6], -0.4, [0.4, 0.9, 0.4], [@teal]},
    {"island", [9.2, 0, -9.0], 0, [2.6, 0.95, 1.2], [@teal, @white]},
    {"crate", [17.3, 0, -5.0], 0.1, [0.9, 0.9, 0.9], ["#c08443", "#8a5a2b"]},
    {"crate", [17.3, 0.9, -5.0], 0.4, [0.9, 0.9, 0.9], ["#c08443", "#8a5a2b"]},
    {"crate", [16.3, 0, -5.1], -0.1, [0.9, 0.9, 0.9], ["#c08443", "#8a5a2b"]},
    {"sack", [15.4, 0, -4.7], 0.4, [0.6, 0.8, 0.5], ["#e7d7b1"]},
    {"dtable", [15.5, 0, -9.5], 0, [1.6, 0.78, 1.0], [@wood]},
    {"chair", [15.5, 0, -8.5], @pi, [0.5, 0.9, 0.5], [@wood, @pink]},
    {"chair", [15.5, 0, -10.5], 0, [0.5, 0.9, 0.5], [@wood, @pink]},
    {"pendant", [12.0, 2.75, -9.0], 0, [0.6, 0.65, 0.6], [@gold, "#fde68a"]},
    {"statue", [5.5, 0, 6.0], -2.2, [0.4, 0.9, 0.4], [@pink]},
    {"statue", [-5.5, 0, 6.5], 2.0, [0.4, 0.9, 0.4], [@gold]},
    {"suitcase", [5.0, 0, 1.2], 0.3, [0.8, 0.55, 0.35], [@pink, @gold]},
    {"suitcase", [5.1, 0.55, 1.3], -0.2, [0.8, 0.55, 0.35], [@teal, @gold]},
    {"statue", [-8.2, 0, 9.5], 1.2, [0.4, 0.9, 0.4], [@teal]},
    {"plant", [-17.3, 0, 0.8], 0, [0.9, 1.9, 0.9], [@gold | @leaf]},
    {"statue", [-15.5, 0, -3.6], 0.5, [0.4, 0.9, 0.4], [@white]},
    {"statue", [15.5, 0, -3.6], -0.5, [0.4, 0.9, 0.4], [@gold]},
    {"fern", [-6.0, 0, -3.6], 0, [0.7, 1.0, 0.7], [@gold | @leaf]},
    {"statue", [-14.5, 0, -8.5], 0.8, [0.4, 0.9, 0.4], [@pink]},
    {"basket", [-15.5, 0, -13.4], 0, [0.55, 0.6, 0.55], ["#d6c29a"]},
    {"fern", [-4.5, 0, -6.5], 0, [0.7, 1.0, 0.7], [@white | @leaf]},
    {"statue", [2.0, 0, -6.0], -1.0, [0.4, 0.9, 0.4], [@white]},
    {"statue", [8.0, 0, -6.0], 2.4, [0.4, 0.9, 0.4], [@pink]},
    {"sack", [17.3, 0, -7.5], -0.3, [0.6, 0.8, 0.5], ["#e7d7b1"]},
    {"crate", [15.8, 0, -13.3], 0.2, [0.9, 0.9, 0.9], ["#c08443", "#8a5a2b"]},
    {"towels", [8.0, 0, 3.0], 0, [0.9, 0.9, 0.5], [@white, @pink, @teal]},
    {"statue", [10.0, 0, 2.0], 0.6, [0.4, 0.9, 0.4], [@teal]}
  ]
  @spots [
    %{pos: [-17.5, 2.2, -6.8], yaw: 1.57, pose: "tuck", pattern: [@wood, @dark]},
    %{pos: [-12.3, 0.0, -11.4], yaw: 0.4, pose: "tuck", pattern: ["#3d6b62", "#2f544d"]},
    %{pos: [-17.6, 0.0, -11.9], yaw: 1.57, pose: "stand", pattern: [@pink, "#db2777"]},
    %{pos: [3.9, 0.12, -12.9], yaw: 1.2, pose: "tuck", pattern: [@white, "#e7e5e4"]},
    %{pos: [5.65, 1.8, -8.0], yaw: -1.57, pose: "tuck", pattern: [@white, @pink]},
    %{pos: [-5.5, 3.4, -13.5], yaw: 0.6, pitch: @pi, pose: "tuck", pattern: [@cream, "#f5e6d3"]},
    %{pos: [17.35, 2.0, -13.5], yaw: 0.0, pose: "tuck", pattern: [@pink, "#f9a8d4"]},
    %{pos: [8.6, 1.62, -13.8], yaw: 0.0, pose: "tuck", pattern: [@wood, @gold]},
    %{pos: [15.5, 0.0, -9.5], yaw: 2.0, pose: "tuck", pattern: ["#a8a29e", "#8b8580"]},
    %{pos: [-13.8, 0.12, 13.55], yaw: 3.14, pose: "tuck", pattern: ["#374151", "#1f2937"]},
    %{pos: [-16.2, 1.25, 13.7], yaw: 3.14, pose: "tuck", pattern: ["#b91c1c", @teal]},
    %{pos: [-10.2, 0.0, 11.4], yaw: 1.0, pose: "tuck", pattern: ["#5c3b22", "#4a2f1b"]},
    %{pos: [0.0, 2.55, 7.5], yaw: 0.8, pose: "perch", pattern: [@gold, "#b8901f"]},
    %{pos: [-2.6, 1.05, 0.33], yaw: 3.14, pose: "tuck", pattern: [@wood, @dark]},
    %{pos: [-3.5, 0.0, 2.15], yaw: 3.14, pose: "tuck", pattern: ["#c9a98c", "#b89878"]},
    %{pos: [6.3, 0.9, 13.3], yaw: 2.2, pose: "tuck", pattern: @leaf},
    %{pos: [16.9, 0.0, 5.6], yaw: 0.0, pose: "tuck", pattern: ["#9fbab6", "#8aa6a2"]},
    %{pos: [4.0, 1.5, -3.6], yaw: 0.0, pose: "tuck", pattern: ["#d6d3d1", "#60a5fa"]},
    %{pos: [2.4, 0.42, 8.05], yaw: 0.0, pose: "tuck", pattern: ["#db2777", "#9d174d"]},
    %{pos: [-6.5, 2.2, 1.0], yaw: 1.57, pose: "tuck", pattern: [@dark, @gold]},
    %{pos: [12.6, 1.1, 13.5], yaw: 3.14, pose: "tuck", pattern: @leaf},
    %{pos: [-17.3, 0.0, 4.4], yaw: 1.57, pose: "tuck", pattern: ["#6e4a2a", @dark]},
    %{pos: [5.4, 0.0, 4.9], yaw: -2.0, pose: "stand", pattern: [@pink, @pink]},
    %{pos: [-15.0, 0.0, -8.0], yaw: 0.6, pose: "perch", pattern: [@pink, @pink]},
    %{pos: [2.8, 0.0, -6.4], yaw: -0.8, pose: "stand", pattern: [@white, @white]},
    %{pos: [10.8, 0.0, 2.3], yaw: 0.4, pose: "perch", pattern: [@teal, @teal]},
    %{pos: [-4.8, 1.0, 12.6], yaw: 1.57, pose: "tuck", pattern: @pine},
    %{pos: [-4.45, 0.4, 12.2], yaw: 0.3, pose: "tuck", pattern: [@red, @gold]},
    %{pos: [15.3, 0.0, 2.1], yaw: -1.2, pose: "tuck", pattern: [@snow, "#e2e8f0"]},
    %{pos: [16.3, 0.0, 9.0], yaw: 1.57, pose: "tuck", pattern: [@snow, "#e2e8f0"]},
    %{pos: [11.6, 0.05, 10.6], yaw: 0.8, pose: "tuck", pattern: [@ice, "#cfeaf7"]}
  ]

  @starts [
    [0.0, 10.0],
    [-1.5, 10.5],
    [1.5, 10.5],
    [-1.0, 12.0],
    [1.0, 12.0],
    [0.0, 13.0],
    [-2.0, 12.5]
  ]
  @nodes %{
    lobby: [0.0, 6.0],
    lobby_s: [0.0, 11.0],
    hall_c: [0.0, -2.0],
    hall_w: [-11.75, -2.0],
    hall_e: [12.4, -2.0],
    lounge_n: [-11.75, 2.5],
    lounge: [-12.5, 7.5],
    pool_n: [12.5, 3.0],
    pool_w: [8.6, 7.0],
    pool_sw: [8.6, 12.5],
    room: [-12.0, -9.0],
    spa: [0.0, -8.5],
    kitchen: [12.25, -9.0]
  }

  @links [
    lobby: :lobby_s,
    lobby: :hall_c,
    lobby: :lounge,
    lobby: :pool_w,
    hall_c: :hall_w,
    hall_c: :hall_e,
    hall_c: :spa,
    hall_w: :lounge_n,
    hall_w: :room,
    hall_e: :pool_n,
    hall_e: :kitchen,
    lounge_n: :lounge,
    pool_n: :pool_w,
    pool_w: :pool_sw
  ]

  def height, do: @height

  @doc "The hotel. Its layout is fixed; the seed only reshuffles who hides where."
  def build(seed) do
    props =
      (walls() ++ Enum.map(@furniture, &item/1))
      |> Enum.with_index()
      |> Enum.map(fn {prop, i} -> Map.put(prop, :id, "h#{i}") end)

    %{
      map: "hotel",
      seed: seed,
      height: @height,
      poses: @poses,
      snow: @snow,
      bounds: [@half_x, @half_z],
      rooms: @rooms,
      props: props
    }
  end

  defp walls do
    across =
      for {z, segments} <- @x_walls, {x0, x1, a, b} <- segments do
        wall((x0 + x1) / 2, z, 0.0, x1 - x0, a, b)
      end

    along =
      for {x, segments} <- @z_walls, {z0, z1, a, b} <- segments do
        wall(x, (z0 + z1) / 2, @pi / 2, z1 - z0, a, b)
      end

    across ++ along
  end

  defp wall(x, z, rot, length, a, b) do
    height = if :pool in [a, b] and :out in [a, b], do: 2.6, else: @height
    snow = if :pool in [a, b] or :out in [a, b], do: [@snow], else: []
    item({"wall", [x, 0, z], rot, [length + 0.2, height, 0.2], [color(a), color(b) | snow]})
  end

  defp color(:out), do: @outside
  defp color(room), do: @walls[room]

  defp item({kind, [x, y, z], rot, [w, h, d], colors}) do
    %{
      kind: kind,
      x: r2(x),
      y: r2(y),
      z: r2(z),
      rot: Float.round(rot * 1.0, 3),
      size: Enum.map([w, h, d], &r2/1),
      c: colors
    }
  end

  @doc "A tucked-away spot for an AI hider, clear of the `taken` positions."
  def hiding_spot(_scene, taken, rng) do
    free = Enum.reject(@spots, &near?(&1.pos, taken))
    {n, rng} = :rand.uniform_s(length(free), rng)
    {Map.put_new(Enum.at(free, n - 1), :pitch, 0.0), rng}
  end

  @doc "Where a player starts the round: in the lobby, clear of the `taken` positions."
  def open_spot(_scene, taken, rng) do
    [x, z] = Enum.find(@starts, List.last(@starts), fn [x, z] -> not near?([x, 0, z], taken) end)
    {%{pos: [x, 0.0, z], yaw: :math.pi(), pose: "stand"}, rng}
  end

  @doc "Where the seeker starts: the middle of the lobby, on its routes."
  def seeker_spot, do: %{pos: [0.0, 0.0, 6.0], yaw: 0.0, pose: "stand"}

  defp near?([x, _, z], taken),
    do: Enum.any?(taken, fn [tx, _, tz] -> :math.sqrt((tx - x) ** 2 + (tz - z) ** 2) < 1.0 end)

  @doc "The name of the room x, z is in."
  def room_of(x, z) do
    Enum.find_value(@rooms, fn %{name: name, x: [x0, x1], z: [z0, z1]} ->
      x >= x0 and x <= x1 and z >= z0 and z <= z1 and name
    end)
  end

  @doc "The point x, z pulled inside the room that holds `rx`, `rz`, clear of its walls."
  def within_room(rx, rz, x, z) do
    %{x: [x0, x1], z: [z0, z1]} = Enum.find(@rooms, &(&1.name == room_of(rx, rz)))
    [min(max(x, x0 + 0.8), x1 - 0.8), min(max(z, z0 + 0.8), z1 - 0.8)]
  end

  @doc "Whether x, z is inside the hotel."
  def walkable?(_scene, x, z), do: abs(x) <= @half_x and abs(z) <= @half_z

  def height_ok?(y, pose, pitch) do
    [height, back, front] = @poses[pose]
    rise = height * :math.cos(pitch)
    tilt = :math.sin(pitch)
    low = min(0, rise) + min(back * tilt, -front * tilt)
    high = max(0, rise) + max(back * tilt, -front * tilt)
    y + low >= -0.01 and y + high <= @height + 0.01
  end

  def center(%{pos: [x, y, z], yaw: yaw, pitch: pitch, pose: pose}) do
    [height, back, front] = @poses[pose]
    offset = (height * :math.sin(pitch) + (front - back) * :math.cos(pitch)) / 2
    lift = (height * :math.cos(pitch) - (front - back) * :math.sin(pitch)) / 2
    [x + offset * :math.sin(yaw), y + lift, z + offset * :math.cos(yaw)]
  end

  def clear?(scene, from, to, blockers) do
    not Enum.any?(scene.props, fn prop ->
      prop.kind in blockers and intersection(prop, from, to) != nil
    end)
  end

  defp intersection(prop, [x, y, z], [tx, ty, tz]) do
    [w, h, d] = prop.size
    c = :math.cos(prop.rot)
    s = :math.sin(prop.rot)
    dx = x - prop.x
    dz = z - prop.z
    vx = tx - x
    vz = tz - z

    {0.0, 1.0}
    |> clip(dx * c - dz * s, vx * c - vz * s, w / 2)
    |> clip(dx * s + dz * c, vx * s + vz * c, d / 2)
    |> clip(y - prop.y - h / 2, ty - y, h / 2)
  end

  defp clip(nil, _, _, _), do: nil

  defp clip(range, offset, delta, half) when abs(delta) < 1.0e-8 do
    if abs(offset) < half, do: range
  end

  defp clip({near, far}, offset, delta, half) do
    a = (-half - offset) / delta
    b = (half - offset) / delta
    enter = max(near, min(a, b))
    exit = min(far, max(a, b))
    if enter < exit, do: {enter, exit}
  end

  def background(scene, [sx, sy, sz], [x, y, z] = center) do
    scale =
      cond do
        y < sy -> y / (sy - y)
        y > sy -> (@height - y) / (y - sy)
        true -> 100
      end

    [tx, _, tz] = stop = [x + (x - sx) * scale, y + (y - sy) * scale, z + (z - sz) * scale]

    hits =
      for prop <- scene.props, {near, _} <- [intersection(prop, center, stop)], do: {near, prop}

    case Enum.min(hits, fn -> nil end) do
      {_, %{kind: "wall", c: [a, b | _]} = wall} ->
        side = (x - wall.x) * :math.sin(wall.rot) + (z - wall.z) * :math.cos(wall.rot)
        if side > 0, do: [a], else: [b]

      {_, prop} ->
        prop.c

      nil when y >= sy ->
        ["#f3e3d3"]

      nil ->
        name = room_of(tx, tz) || room_of(x, z)
        [Enum.find(scene.rooms, &(&1.name == name)).floor]
    end
  end

  @doc "A random point on the seeker's routes."
  def wander_node(rng) do
    names = Map.keys(@nodes)
    {n, rng} = :rand.uniform_s(length(names), rng)
    {Enum.at(names, n - 1), rng}
  end

  @doc "The route node closest to x, z."
  def nearest_node(x, z) do
    Enum.min_by(@nodes, fn {_, [nx, nz]} -> (nx - x) ** 2 + (nz - z) ** 2 end) |> elem(0)
  end

  @doc "The points to walk through from x, z to the node `goal`, joining the routes at the nearest node."
  def route(x, z, goal) do
    start = nearest_node(x, z)
    Enum.map(path([[start]], goal, MapSet.new([start])), &@nodes[&1])
  end

  defp path([[goal | _] = route | _], goal, _seen), do: Enum.reverse(route)

  defp path([[at | _] = route | rest], goal, seen) do
    next = for {a, b} <- @links, n = other(a, b, at), n && n not in seen, do: n
    path(rest ++ Enum.map(next, &[&1 | route]), goal, MapSet.union(seen, MapSet.new(next)))
  end

  defp other(at, b, at), do: b
  defp other(a, at, at), do: a
  defp other(_, _, _), do: nil

  defp r2(v), do: Float.round(v * 1.0, 2)
end
