#!/bin/bash
cd "$(dirname "$0")" || exit 1
export HF_HUB_OFFLINE=1
exec .llm/venv/bin/python -m mlx_lm server --model .llm/models/gemma4-31b --host 127.0.0.1 --port 8029
