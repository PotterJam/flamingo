defmodule ArenaBenchmark do
  use Plug.Router

  entry = "tools/arena/benchmark/run.ts"
  @flags ["--bundle", "--format=esm"]
  {bundle, 0} = System.cmd(Esbuild.bin_path(), [entry | @flags])
  @bundle bundle
  @world Jason.encode!(Flamingo.GameModes.Arena.Rules.world("santas_grotto"))

  plug Plug.Static, at: "/assets/arena", from: Path.expand("priv/static/assets/arena")
  plug Plug.Static, at: "/images/arena", from: Path.expand("priv/static/images/arena")
  plug :match
  plug :dispatch

  get "/" do
    conn
    |> put_resp_header("x-amp-review-widget", "off")
    |> put_resp_content_type("text/html")
    |> send_file(200, Path.join(__DIR__, "index.html"))
  end

  get "/arena.css" do
    conn |> put_resp_content_type("text/css") |> send_file(200, "assets/css/arena.css")
  end

  get "/benchmark.js" do
    conn |> put_resp_content_type("text/javascript") |> send_resp(200, @bundle)
  end

  get "/baseline.js" do
    dir = Path.join(Mix.Project.build_path(), "arena-baseline-#{System.unique_integer([:positive])}")
    entry = Path.join(dir, "tools/arena/benchmark/run.ts")

    try do
      File.mkdir_p!(Path.dirname(entry))
      {archive, 0} = System.cmd("git", ~w(archive 34ab4ee assets/js/arena))
      :ok = :erl_tar.extract({:binary, archive}, cwd: String.to_charlist(dir))
      File.cp!(Path.join(__DIR__, "run.ts"), entry)
      {bundle, 0} = System.cmd(Esbuild.bin_path(), [entry | @flags])
      conn |> put_resp_content_type("text/javascript") |> send_resp(200, bundle)
    after
      File.rm_rf!(dir)
    end
  end

  get "/world" do
    conn |> put_resp_content_type("application/json") |> send_resp(200, @world)
  end

  post "/results" do
    with {:ok, body, conn} <- read_body(conn, length: 8192),
         {:ok, %{"results" => results} = report} when is_list(results) <- Jason.decode(body) do
      IO.puts(Jason.encode!(report))
      send_resp(conn, 204, "")
    else
      _ -> send_resp(conn, 400, "Invalid report")
    end
  end

  match _ do
    send_resp(conn, 404, "")
  end
end

Application.ensure_all_started(:bandit)
port = System.get_env("PORT", "4041") |> String.to_integer()
{:ok, _} = Bandit.start_link(plug: ArenaBenchmark, ip: {127, 0, 0, 1}, port: port)
Process.sleep(:infinity)
