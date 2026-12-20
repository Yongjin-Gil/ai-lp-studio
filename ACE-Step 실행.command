#!/bin/bash
cd "$(dirname "$0")/.ace-step" || exit 1
export ACESTEP_PROJECT_ROOT="$PWD"
export ACESTEP_LM_BACKEND=mlx ACESTEP_INIT_LLM=true ACESTEP_LM_MODEL_PATH=acestep-5Hz-lm-4B ACESTEP_CONFIG_PATH=acestep-v15-xl-sft
exec .mac-venv/bin/python -m acestep.api_server --host 127.0.0.1 --port 8019
