#!/bin/bash

echo "lazy mode: activated:"

if [[ $1 == "init" ]] ; then
    echo "initializing docker"
    docker compose -f ./compose.yaml up -d
elif [[ $1 == "build" ]] ; then
    echo "building docker"
    docker compose -f ./compose.yaml build
elif [[ $1 == "debug" ]] ; then
    echo "building docker"
    docker compose up --build
else
    echo "stopping docker"
    docker compose -f ./compose.yaml stop
fi