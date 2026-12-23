#!/usr/bin/env bash
# Проверка основных сценариев API на запущенной системе (docker compose up).
# Запуск: bash smoke_test.sh [адрес]   (по умолчанию http://localhost:8080)
set -u
BASE=${1:-http://localhost:8080}/api
JAR=$(mktemp)
FAIL=0
check() { if [[ "$2" == *"$3"* ]]; then echo "OK   $1"; else echo "FAIL $1: ожидалось «$3», получено: $2"; FAIL=1; fi; }
# Тело через stdin: в Windows аргументы командной строки curl получает не в UTF-8 и кириллица портится.
post() { printf '%s' "$2" | curl -s -w ' HTTP%{http_code}' -b "$JAR" -c "$JAR" -H 'Content-Type: application/json' -X POST "$BASE$1" --data-binary @-; }
get() { curl -s -w ' HTTP%{http_code}' -b "$JAR" -c "$JAR" "$BASE$1"; }

check "без входа API закрыт" "$(get /parts)" "HTTP401"

CAP=$(get /auth/captcha); CAP_ID=$(echo "$CAP" | sed -E 's/.*"id":"([^"]+)".*/\1/')
check "капча отдаёт картинку" "$CAP" "data:image/svg+xml;base64"
check "пароль без заглавной буквы" "$(post /auth/register '{"fullName":"Test User","login":"smoke0","password":"secret1","password2":"secret1","captchaId":"x","captchaCode":"x"}')" "заглавная буква"
check "пароли не совпадают" "$(post /auth/register "{\"fullName\":\"Тест Тестов\",\"login\":\"smoke1\",\"password\":\"secret1\",\"password2\":\"secret2\",\"captchaId\":\"$CAP_ID\",\"captchaCode\":\"XXXXX\"}")" "Пароли не совпадают"
check "капча одноразовая/неверная" "$(post /auth/register "{\"fullName\":\"Тест Тестов\",\"login\":\"smoke1\",\"password\":\"secret1\",\"password2\":\"secret1\",\"captchaId\":\"$CAP_ID\",\"captchaCode\":\"XXXXX\"}")" "Неверный код"

check "неверный пароль" "$(post /auth/login '{"login":"admin","password":"wrong"}')" "HTTP401"
check "вход admin" "$(post /auth/login '{"login":"admin","password":"admin123"}')" "HTTP200"
check "фильтр «только заканчивающиеся» (low=1)" "$(get '/parts?low=1')" "HTTP200"
check "сводка" "$(get /dashboard)" '"positions":'
check "поиск по-русски без учёта регистра" "$(get '/parts?q=%D0%B3%D0%B8%D0%B4%D1%80%D0%BE%D0%A6%D0%98%D0%9B')" "Гидроцилиндр рулевой"

PART=$(get '/parts?sort=name' | sed -E 's/^\[\{"id":([0-9]+),.*"quantity":([0-9]+),.*/\1 \2/' | head -c 20)
ID=${PART%% *}
check "выдача больше остатка запрещена" "$(post /parts/$ID/move '{"kind":"out","qty":99999,"comment":"тест"}')" "Недостаточно на складе"
check "выдача без основания запрещена" "$(post /parts/$ID/move '{"kind":"out","qty":1,"comment":""}')" "HTTP400"
BEFORE=$(get /parts/$ID | sed -E 's/.*"quantity":([0-9]+).*/\1/')
post /parts/$ID/move '{"kind":"in","qty":2,"comment":"smoke-тест"}' >/dev/null
AFTER=$(get /parts/$ID | sed -E 's/.*"quantity":([0-9]+).*/\1/')
check "приход увеличивает остаток ($BEFORE -> $AFTER)" "$((AFTER - BEFORE))" "2"
post /parts/$ID/move '{"kind":"out","qty":2,"comment":"smoke-тест, откат"}' >/dev/null

check "дубликат артикула" "$(post /parts '{"article":"SO 7262","name":"x","category":"Фильтры","unit":"шт","price":1,"minQty":0,"quantity":0}')" "уже есть"

rm -f "$JAR"
[ $FAIL -eq 0 ] && echo "Все проверки пройдены" || { echo "Есть ошибки"; exit 1; }
