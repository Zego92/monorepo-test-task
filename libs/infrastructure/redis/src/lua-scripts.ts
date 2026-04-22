export const INCREMENT_AND_RESET_ON_THRESHOLD_LUA = `local n = redis.call('INCR', KEYS[1])
redis.call('EXPIRE', KEYS[1], ARGV[1])
if n >= tonumber(ARGV[2]) then
  redis.call('DEL', KEYS[1])
  return { n, 1 }
end
return { n, 0 }
`;
