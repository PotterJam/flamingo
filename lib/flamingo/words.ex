defmodule Flamingo.Words do
  @max_custom_words 3_000
  @word_list_options [
    {"Default", :default},
    {"Films", :films},
    {"Landmarks & places", :landmarks},
    {"Animals", :animals},
    {"Christmas", :christmas},
    {"Custom", :custom}
  ]
  @word_list_ids Enum.map(@word_list_options, &elem(&1, 1))

  @default_words_path Path.expand("../../priv/words/default.txt", __DIR__)
  @films_words_path Path.expand("../../priv/words/films.txt", __DIR__)
  @landmarks_words_path Path.expand("../../priv/words/landmarks.txt", __DIR__)
  @animals_words_path Path.expand("../../priv/words/animals.txt", __DIR__)
  @christmas_words_path Path.expand("../../priv/words/christmas.txt", __DIR__)

  @external_resource @default_words_path
  @external_resource @films_words_path
  @external_resource @landmarks_words_path
  @external_resource @animals_words_path
  @external_resource @christmas_words_path

  @word_lists %{
    default: File.read!(@default_words_path) |> String.split("\n", trim: true),
    films: File.read!(@films_words_path) |> String.split("\n", trim: true),
    landmarks: File.read!(@landmarks_words_path) |> String.split("\n", trim: true),
    animals: File.read!(@animals_words_path) |> String.split("\n", trim: true),
    christmas: File.read!(@christmas_words_path) |> String.split("\n", trim: true)
  }

  def random_choices(n \\ 3, excluded_words \\ MapSet.new(), options \\ []) do
    custom_words = Keyword.get(options, :custom_words, [])
    include_default_words = Keyword.get(options, :include_default_words, false)
    word_list = Keyword.get(options, :word_list, :default)

    words = available_words(custom_words, include_default_words, word_list)

    words
    |> Enum.reject(&MapSet.member?(excluded_words, &1))
    |> Enum.take_random(n)
  end

  def word_list_options, do: @word_list_options

  @doc """
  Masks a word while preserving punctuation, symbols, whitespace, and revealed grapheme indices.
  """
  def mask(word, revealed_indices \\ []) do
    revealed = MapSet.new(revealed_indices)

    word
    |> String.graphemes()
    |> Enum.with_index()
    |> Enum.map_join(fn {char, index} ->
      if char =~ ~r/^[\p{P}\p{S}\s]+$/u or MapSet.member?(revealed, index),
        do: char,
        else: "_"
    end)
  end

  def parse_word_list(value, fallback),
    do: Enum.find(@word_list_ids, fallback, &(Atom.to_string(&1) == value))

  def validate_word_list(word_list) when word_list in @word_list_ids,
    do: {:ok, word_list}

  def validate_word_list(_word_list), do: {:error, :invalid_word_list}

  defp available_words([], _include_default_words, :custom), do: []

  defp available_words([], _include_default_words, word_list),
    do: Map.fetch!(@word_lists, word_list)

  defp available_words(custom_words, false, _word_list), do: custom_words
  defp available_words(custom_words, true, :custom), do: custom_words

  defp available_words(custom_words, true, word_list) do
    Enum.uniq_by(custom_words ++ Map.fetch!(@word_lists, word_list), &String.downcase/1)
  end

  def parse_custom_words(text) when is_binary(text) do
    words =
      text
      |> String.split(~r/\R/)
      |> Enum.map(&String.trim/1)
      |> Enum.reject(&(&1 == ""))
      |> Enum.uniq()

    validate_custom_words(words)
  end

  def validate_custom_words(words) when is_list(words) do
    cond do
      length(words) > @max_custom_words ->
        {:error, :too_many_custom_words}

      Enum.any?(
        words,
        &(not is_binary(&1) or &1 == "" or String.contains?(&1, [",", "\n", "\r"]))
      ) ->
        {:error, :invalid_custom_words}

      true ->
        {:ok, words}
    end
  end

  def validate_custom_words(_words), do: {:error, :invalid_custom_words}
end
