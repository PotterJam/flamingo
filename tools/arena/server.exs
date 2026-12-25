Code.require_file("level.exs", __DIR__)

defmodule ArenaEditor do
  use Plug.Router

  @levels "priv/arena/levels"
  plug Plug.Static, at: "/art", from: Path.expand("priv/static/images/arena")
  plug Plug.Static, at: "/", from: Path.join(__DIR__, "public")
  plug :match
  plug :dispatch

  get "/" do
    conn
    |> put_resp_content_type("text/html")
    |> send_file(200, Path.join(__DIR__, "public/index.html"))
  end

  get "/levels" do
    names = Path.wildcard("#{@levels}/*.json") |> Enum.map(&Path.basename(&1, ".json"))
    conn |> put_resp_content_type("application/json") |> send_resp(200, Jason.encode!(names))
  end

  get "/levels/:id" do
    with true <- valid?(id),
         {:ok, body} <- File.read(path(id)),
         :ok <- ArenaEditor.Level.check(body) do
      conn
      |> put_resp_content_type("application/json")
      |> put_resp_header("x-revision", revision(body))
      |> send_resp(200, body)
    else
      message when is_binary(message) -> send_resp(conn, 422, message)
      _ -> send_resp(conn, 404, "Map not found")
    end
  end

  put "/levels/:id" do
    with true <- valid?(id),
         ["same-origin"] <- get_req_header(conn, "sec-fetch-site"),
         [expected] <- get_req_header(conn, "x-revision"),
         {:ok, body, conn} <- read_body(conn),
         :ok <- ArenaEditor.Level.check(body),
         data = body <> "\n",
         :ok <- :global.trans({path(id), self()}, fn -> write(path(id), expected, data) end) do
      conn |> put_resp_header("x-revision", revision(data)) |> send_resp(204, "")
    else
      :conflict -> send_resp(conn, 409, "File changed on disk. Use Save as to keep your edits.")
      message when is_binary(message) -> send_resp(conn, 422, message)
      {:error, reason} -> send_resp(conn, 500, "Could not save: #{:file.format_error(reason)}")
      _ -> send_resp(conn, 400, "Invalid map or request")
    end
  end

  match _ do
    send_resp(conn, 404, "Not found")
  end

  defp valid?(id), do: Regex.match?(~r/\A[a-z0-9_-]+\z/, id)
  defp path(id), do: "#{@levels}/#{id}.json"
  defp revision(body), do: Base.encode16(:crypto.hash(:sha256, body))

  defp write(path, expected, data) do
    current =
      case File.read(path) do
        {:ok, body} -> revision(body)
        {:error, :enoent} -> "new"
        error -> error
      end

    case current do
      ^expected ->
        tmp = path <> ".tmp"
        with :ok <- File.write(tmp, data), do: File.rename(tmp, path)

      {:error, _} = error ->
        error

      _ ->
        :conflict
    end
  end
end

Application.ensure_all_started(:bandit)
{:ok, _} = Bandit.start_link(plug: ArenaEditor, ip: {127, 0, 0, 1}, port: 4040)
IO.puts("Arena editor: http://127.0.0.1:4040")
Process.sleep(:infinity)
